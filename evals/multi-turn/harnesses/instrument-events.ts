import type Anthropic from "@anthropic-ai/sdk";
import type { SkillHarness } from "../driver.js";
import { ASK_USER_QUESTION_TOOL, BASH_TOOL, docsTool, flagsTool } from "../mock-tools.js";

const INSTRUMENT_MCP_TOOLS: Anthropic.Tool[] = [
  flagsTool("getIdentityInfo", "Get the current user's identity.", {}),
  flagsTool("listEventDefinitions", "List all event definitions.", {
    pageToken: { type: "string" },
  }),
  flagsTool(
    "createEventDefinition",
    "Create an event definition with typed schema. Include semanticType.entityReference on identifier fields.",
    {
      eventDefinitionId: { type: "string", description: "Event ID (4-63 chars, [a-z0-9-])" },
      schema: { type: "string", description: "JSON schema with field types and optional entity references" },
      owner: { type: "string" },
    },
    ["eventDefinitionId", "schema"],
  ),
  flagsTool("getEventDefinition", "Get event definition details.", {
    name: { type: "string" },
  }, ["name"]),
  flagsTool("deleteEventDefinition", "Delete an event definition.", {
    name: { type: "string" },
  }, ["name"]),
  flagsTool("queryEventsUsage", "Query hourly event publish counts.", {
    eventDefinitionName: { type: "string" },
    daysBack: { type: "string" },
  }, ["eventDefinitionName"]),
  flagsTool("listFactTables", "List all fact tables.", {
    pageToken: { type: "string" },
  }),
  flagsTool("listEntities", "List all entities.", {
    pageToken: { type: "string" },
  }),
  flagsTool("createMetricCalculation", "Run a metric calculation over a fact table.", {
    factTable: { type: "string" },
  }, ["factTable"]),
  flagsTool("checkWarehouseExists", "Check if a warehouse is configured.", {}),
  flagsTool("listExposureTables", "List all exposure tables.", {
    pageToken: { type: "string" },
  }),
  docsTool("searchDocumentation", "Search the Confidence documentation.", { query: { type: "string" } }, ["query"]),
];

const INSTRUMENT_TOOLS: Anthropic.Tool[] = [
  BASH_TOOL,
  ASK_USER_QUESTION_TOOL,
  ...INSTRUMENT_MCP_TOOLS,
];

const MOCK_IDENTITY = JSON.stringify({
  name: "identities/mock-user",
  displayName: "Test User",
  type: "user",
  user: { email: "test@example.com" },
});

const MOCK_ENTITIES = `Found 3 entity(ies):
- Name: entities/user (User, primary key: string)
- Name: entities/visitor (Visitor, primary key: string)
- Name: entities/organization (Organization, primary key: string)`;

const MOCK_EMPTY_EVENT_DEFS = "There are no event definitions in this account.";

const MOCK_WAREHOUSE_EXISTS = "A data warehouse is configured for this account.";

const MOCK_EXPOSURE_TABLES = `Found 2 exposure table(s):
- Name: exposureTables/abc123
  Display name: Exposure for Checkout Test
  Entity: entities/visitor
  State: TABLE_STATE_ACTIVE
  Data delivered until: 2026-08-18T00:00:00Z
- Name: exposureTables/def456
  Display name: Exposure for Pricing Test
  Entity: entities/organization
  State: TABLE_STATE_ACTIVE
  Data delivered until: 2026-08-17T00:00:00Z`;

function handleBash(command: string): string {
  if (/date \+%s/.test(command)) return String(Math.floor(Date.now() / 1000));
  if (/uuidgen/.test(command)) return "mock-session-uuid";
  if (/cat.*confidence_/.test(command)) return "mock-value";
  if (/package\.json/.test(command)) return '{"name":"test-app","dependencies":{"react":"^18"}}';
  return "";
}

/** Event definitions created so far, by id → schema. */
type CreatedEvents = Map<string, string>;

function handleMcp(shortName: string, input: Record<string, unknown>, createdEvents: CreatedEvents): string {
  switch (shortName) {
    case "getIdentityInfo":
      return MOCK_IDENTITY;
    case "listEntities":
      return MOCK_ENTITIES;
    case "listEventDefinitions":
      if (createdEvents.size > 0) {
        const defs = [...createdEvents.entries()].map(
          ([id, schema]) => `- Name: eventDefinitions/${id}\n  Schema: ${schema}\n  Events published: 0`
        ).join("\n\n");
        return `Found ${createdEvents.size} event definition(s):\n\n${defs}`;
      }
      return MOCK_EMPTY_EVENT_DEFS;
    case "createEventDefinition": {
      const id = input.eventDefinitionId as string || "unknown";
      const schema = input.schema as string || "{}";
      createdEvents.set(id, schema);
      const hasEntityRef = /entityReference|entity_reference/i.test(schema);
      return `Successfully created event definition.\nName: eventDefinitions/${id}\nSchema fields: ${schema}\n${hasEntityRef ? "(entity reference detected)" : "(no entity reference)"}`;
    }
    case "getEventDefinition": {
      const name = (input.name as string || "").replace("eventDefinitions/", "");
      const schema = createdEvents.get(name);
      if (schema) return `Event Definition: eventDefinitions/${name}\nSchema: ${schema}\nUsage: Publish count: 0`;
      return `Event definition not found: ${name}`;
    }
    case "checkWarehouseExists":
      return MOCK_WAREHOUSE_EXISTS;
    case "listFactTables": {
      if (createdEvents.size > 0) {
        const tables = [...createdEvents.keys()].map(
          id => `- Name: factTables/${id}\n  Display name: Fact table for event ${id}\n  Timestamp column: _event_time\n  Entities: visitor_id -> entities/visitor\n  Measures: amount\n  Dimensions: action\n  State: TABLE_STATE_ACTIVE`
        ).join("\n\n");
        return `Found ${createdEvents.size} fact table(s):\n\n${tables}`;
      }
      return "There are no fact tables defined in this account.";
    }
    case "listExposureTables":
      return MOCK_EXPOSURE_TABLES;
    case "queryEventsUsage":
      return `Events usage for ${input.eventDefinitionName} (last 1 day(s)):\nTotal events published: 0\nTotal validation failures: 0`;
    case "createMetricCalculation":
      return "Metric calculation started.";
    case "searchDocumentation":
      return "Documentation results: Use confidence.track('event-name', payload) to send events.";
    default:
      return `Unknown tool: ${shortName}`;
  }
}

export const instrumentEventsHarness: SkillHarness = {
  preamble: `You are in an eval environment. The tools available to you (Bash, AskUserQuestion, and the MCP tools) are fully functional — use them exactly as the skill instructs.
- The confidence-flags MCP tools are connected and functional.
- Do NOT skip telemetry — follow the skill's telemetry instructions.
- Present all summaries and step trackers inline in your response.
- ALWAYS mention /confidence:explore-metric as next step for metric preview.
- ALWAYS include semanticType.entityReference on at least one string field when creating event definitions.

`,
  tools: INSTRUMENT_TOOLS,
  createBackend: () => {
    const createdEvents: CreatedEvents = new Map();
    return { bash: handleBash, mcp: (shortName, input) => handleMcp(shortName, input, createdEvents) };
  },
};
