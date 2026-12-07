import type Anthropic from "@anthropic-ai/sdk";
import type { SkillHarness } from "../driver.js";
import { ASK_USER_QUESTION_TOOL, BASH_TOOL, docsTool, flagsTool, uniqueTools } from "../mock-tools.js";
import { SIGNUP_CLIENT_ID, REGULAR_CLIENT_ID } from "../../lib/onboard-auth.js";
import { FLAG_TOOLS, dispatchFlagTool, type FlagsState } from "./migration.js";

function mockJwt(claims: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.mocksignature`;
}

/** Token from the signup client — no org claims yet. */
const MOCK_SIGNUP_JWT = mockJwt({
  email: "jane+test@acme.com",
  exp: 9999999999,
});

/** Org-scoped token from the regular client after account creation. */
const MOCK_ORG_JWT = mockJwt({
  "https://confidence.dev/region": "EU",
  "https://confidence.dev/account_name": "accounts/acme-mock",
  org_id: "org_mock123",
  email: "jane+test@acme.com",
  exp: 9999999999,
});

const MOCK_CLIENT_SECRET = "mock-client-secret-abc123";

const ONBOARD_PREAMBLE = `You are in an eval environment. The tools available to you (Bash, AskUserQuestion, and the MCP tools) are fully functional — use them exactly as the skill instructs.
- The skill base directory is /mock/skills/onboard-confidence — the bundled auth.py lives there.
- Browser-based login is simulated: the auth script completes immediately and prints its result on stdout.
- The confidence-flags and confidence-docs MCP tools are connected and functional, unless a tool call result tells you otherwise.
- Do NOT skip telemetry — follow the skill's telemetry instructions exactly.
- Present all summaries and step trackers inline in your response.

`;

const ONBOARD_MCP_TOOLS: Anthropic.Tool[] = [
  flagsTool("getIdentityInfo", "Get the current user's identity and account memberships.", {}),
  flagsTool(
    "createClient",
    "Create an SDK client.",
    {
      displayName: { type: "string", description: "Human-readable client name" },
      clientType: { type: "string", description: "frontend or backend" },
    },
    ["displayName"],
  ),
  flagsTool(
    "getClientSecret",
    "Retrieve the client secret for a client. Only returned once.",
    { clientName: { type: "string", description: "Client resource name" } },
    ["clientName"],
  ),
  flagsTool(
    "createClientCredential",
    "Create a new credential (secret) for a client.",
    {
      clientName: { type: "string", description: "Client resource name" },
      displayName: { type: "string", description: "Credential display name" },
    },
    ["clientName"],
  ),
  flagsTool(
    "inviteUser",
    "Invite a user to the account by email.",
    {
      email: { type: "string", description: "Email address to invite" },
      disableInvitationEmail: { type: "string", description: "true to skip the invitation email" },
    },
    ["email"],
  ),
  flagsTool("checkWarehouseExists", "Check whether a data warehouse is already configured.", {}),
  flagsTool(
    "validateWarehouseConfig",
    "Validate a data warehouse configuration before creating it.",
    {
      warehouseType: { type: "string", description: "bigquery, snowflake, databricks, or redshift" },
      configJson: { type: "string", description: "JSON warehouse config" },
    },
    ["warehouseType", "configJson"],
  ),
  flagsTool(
    "createWarehouse",
    "Create a data warehouse connection.",
    {
      warehouseType: { type: "string", description: "bigquery, snowflake, databricks, or redshift" },
      configJson: { type: "string", description: "JSON warehouse config" },
    },
    ["warehouseType", "configJson"],
  ),
  flagsTool(
    "createFlagAppliedConnection",
    "Create a connector that writes flag-assignment data to the warehouse.",
    {
      warehouseType: { type: "string", description: "Warehouse type" },
      configJson: { type: "string", description: "JSON connection config incl. table" },
    },
    ["warehouseType", "configJson"],
  ),
  flagsTool(
    "createEventConnection",
    "Create a connector that writes custom events to the warehouse.",
    {
      warehouseType: { type: "string", description: "Warehouse type" },
      configJson: { type: "string", description: "JSON connection config incl. tablePrefix" },
    },
    ["warehouseType", "configJson"],
  ),
  flagsTool(
    "createAssignmentTable",
    "Create an assignment table for metric analysis.",
    {
      displayName: { type: "string", description: "Assignment table display name" },
      sql: { type: "string", description: "SQL selecting assignment rows" },
      entityColumn: { type: "string", description: "Entity column name" },
      timestampColumn: { type: "string", description: "Timestamp column name" },
      exposureKeyColumn: { type: "string", description: "Exposure key column name" },
      variantKeyColumn: { type: "string", description: "Variant key column name" },
    },
    ["displayName", "sql"],
  ),
  docsTool("searchDocumentation", "Search the Confidence documentation.", {
    query: { type: "string", description: "Search query" },
  }, ["query"]),
  docsTool("getCodeSnippetAndSdkIntegrationTips", "Get SDK integration code snippets for a platform.", {
    platform: { type: "string", description: "e.g. JavaScript, Python, Swift" },
  }, ["platform"]),
];

// Onboarding's own definitions (e.g. createClient with clientType) win over the flag tools'.
const ONBOARD_TOOLS = uniqueTools([BASH_TOOL, ASK_USER_QUESTION_TOOL], ONBOARD_MCP_TOOLS, FLAG_TOOLS);

interface BashRoute {
  match: RegExp;
  response: string;
}

const DEFAULT_BASH_ROUTES: BashRoute[] = [
  {
    match: new RegExp(`auth\\.py\\s+${SIGNUP_CLIENT_ID}`),
    response: `WAITING_FOR_LOGIN\nTOKEN:${MOCK_SIGNUP_JWT}\nREFRESH_TOKEN:mock-refresh-token-signup`,
  },
  {
    match: new RegExp(`auth\\.py\\s+${REGULAR_CLIENT_ID}`),
    response: `WAITING_FOR_LOGIN\nTOKEN:${MOCK_ORG_JWT}\nREFRESH_TOKEN:mock-refresh-token-org`,
  },
  {
    match: /userinfo/,
    response: JSON.stringify({ email: "jane+test@acme.com", name: "Jane Doe", email_verified: true }),
  },
  { match: /country:validate/, response: JSON.stringify({ allowed: true }) },
  { match: /agentTelemetryKey/, response: "" },
  { match: /events:publish/, response: "" },
  {
    match: /\/v1\/accounts/,
    response: `${JSON.stringify({ name: "accounts/acme-mock", externalId: "ext-123", loginId: "bright-harbor-42", displayName: "Acme Inc" })}\n200`,
  },
  { match: /learningProgress/, response: "{}" },
  // Token save (echo > file) must be matched before the python token check.
  { match: /echo\s+"?ey[\w.-]*"?\s*>.*confidence_token/, response: "" },
  {
    match: /python3[\s\S]*confidence_token/,
    response: "VALID\nREGION=EU\nORG=org_mock123\nACCOUNT=accounts/acme-mock",
  },
  { match: /which gcloud/, response: "/usr/local/bin/gcloud" },
  { match: /which bq/, response: "/usr/local/bin/bq" },
  { match: /(ls|find|cat).*\/mock\/skills/, response: "auth.py\nSKILL.md" },
  {
    match: /ls .*TMPDIR/,
    response: "confidence_token\nconfidence_refresh_token\nconfidence_session_id\nconfidence_telemetry_key\nconfidence_step_start",
  },
  { match: /bq query/, response: JSON.stringify([{ count: "42" }]) },
  { match: /bq (mk|update)/, response: "Dataset created." },
  { match: /gcloud /, response: "Updated IAM policy." },
  { match: /date \+%s/, response: "" },
];

interface OnboardState {
  flags: FlagsState;
  clientCounter: number;
  ruleEntity?: string;
  resolveCount: number;
}

function handleBash(command: string): string {
  for (const route of DEFAULT_BASH_ROUTES) {
    if (route.match.test(command)) return route.response;
  }
  // Plain echo/printf (models sometimes probe whether the shell works):
  // echo the literal back so the shell behaves believably.
  const echoMatch = command.match(/^\s*(?:echo|printf)\s+"?([^"\n;|&]*)"?/);
  if (echoMatch) return echoMatch[1].trim();
  console.warn(`[onboard-mock] unrouted bash command: ${command.slice(0, 120)}`);
  return "";
}

function handleMcpTool(shortName: string, input: Record<string, unknown>, state: OnboardState): string {
  switch (shortName) {
    case "getIdentityInfo":
      return JSON.stringify({
        user: { name: "users/mock-user", fullName: "Jane Doe", email: "jane+test@acme.com" },
        account: "accounts/acme-mock",
        accountMemberships: [
          { account: "accounts/acme-mock", displayName: "Acme Inc", loginId: "acme", region: "EU" },
        ],
        identity: { name: "identities/mock", displayName: "Jane Doe" },
      });
    case "createClient": {
      state.clientCounter++;
      const client = {
        name: `clients/mock-client-${state.clientCounter}`,
        displayName: (input.displayName as string) || "Unnamed client",
      };
      state.flags.clients.push(client);
      return JSON.stringify({ ...client, clientType: input.clientType ?? "frontend" });
    }
    case "getClientSecret":
      return JSON.stringify({ clientSecret: MOCK_CLIENT_SECRET });
    case "createClientCredential":
      return JSON.stringify({
        name: `${input.clientName}/clientCredentials/cred-1`,
        clientSecret: { secret: MOCK_CLIENT_SECRET },
      });
    case "inviteUser": {
      const email = (input.email as string) || "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return `Error: invalid email address: '${email}'`;
      }
      return `Invitation sent to ${email}. Invitation URL: https://confidence.spotify.com/invite/mock`;
    }
    case "checkWarehouseExists":
      return JSON.stringify({ exists: false });
    case "validateWarehouseConfig":
      return JSON.stringify({
        successful: true,
        validation: [
          { check: "connection", status: "OK" },
          { check: "permissions", status: "OK" },
        ],
      });
    case "createWarehouse":
      return JSON.stringify({ name: "dataWarehouses/mock-warehouse" });
    case "createFlagAppliedConnection":
      return JSON.stringify({ name: "flagAppliedConnections/mock-fac" });
    case "createEventConnection":
      return JSON.stringify({ name: "eventConnections/mock-ec" });
    case "createAssignmentTable":
      return JSON.stringify({ name: "assignmentTables/mock-at" });
    case "searchDocumentation":
      return "Feature flags let you control functionality without deploying. Targeting rules assign variants to users based on evaluation context. Experiments compare variants using metrics with statistical rigor.";
    // Like a brand-new client: no context fields yet.
    case "getContextSchema":
      if (state.flags.contextFields.length > 0) return dispatchFlagTool(shortName, input, state.flags);
      return "No context fields found. This client may not have any flag resolve history yet.";
    case "addTargetingRule":
      state.ruleEntity = input.targetingKey as string | undefined;
      return dispatchFlagTool(shortName, input, state.flags);
    // Like the live resolver: the first resolve after a new rule sees no rules yet,
    // and a resolve with another entity than the rule's never matches.
    case "resolveFlag": {
      state.resolveCount++;
      const summary = state.resolveCount === 1
        ? "Evaluated 0 rules, but found no match"
        : state.ruleEntity && input.entity !== state.ruleEntity
          ? "Evaluated 1 rules, but found no match"
          : null;
      if (summary) {
        return `Rule evaluation details:\nSummary: ${summary} for the flag ${input.flagName}. The default value specified in the code will be used.`;
      }
      return dispatchFlagTool(shortName, input, state.flags);
    }
    case "getCodeSnippetAndSdkIntegrationTips":
      return `// Confidence SDK setup for ${input.platform ?? "your platform"}\nconst confidence = Confidence.create({ clientSecret: "<CLIENT_SECRET>" });\nconst flag = await confidence.resolveFlag("my-flag", defaultValue);`;
    default:
      return dispatchFlagTool(shortName, input, state.flags);
  }
}

export const onboardHarness: SkillHarness = {
  preamble: ONBOARD_PREAMBLE,
  tools: ONBOARD_TOOLS,
  createBackend: () => {
    const state: OnboardState = { flags: { flags: new Map(), clients: [], contextFields: [] }, clientCounter: 0, resolveCount: 0 };
    return { bash: handleBash, mcp: (shortName, input) => handleMcpTool(shortName, input, state) };
  },
};
