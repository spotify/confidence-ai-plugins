import type { Scenario, Trace } from "./types.js";
import { llmScore } from "../lib/scorers/llm-judge.js";
import type { Score } from "../lib/types.js";
import { shortToolName } from "./mock-tools.js";
import { getProse } from "./trace.js";

export interface TaskOutput {
  trace: Trace;
  error?: string;
}

export type MultiTurnScorer = (args: { input: Scenario; output: TaskOutput }) => Promise<Score>;

function summarizeToolCalls(trace: Trace): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const tc of trace.toolCalls) {
    const short = shortToolName(tc.name);
    counts[short] = (counts[short] || 0) + 1;
  }
  return counts;
}

export const AssertionsPassed: MultiTurnScorer = async ({ input: scenario, output: { trace, error } }) => {
  if (error) return { name: "AssertionsPassed", score: 0, metadata: { error } };

  const results = await Promise.all(scenario.assertions.map((a) => a(trace)));
  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  if (passed < total) {
    const failed = results.filter((r) => !r.passed).map((r) => `${r.assertionName} — ${r.message}`);
    console.error(`  [${scenario.name}] ${passed}/${total} assertions passed. FAILED:\n    ${failed.join("\n    ")}`);
  }

  return {
    name: "AssertionsPassed",
    score: total > 0 ? passed / total : 1,
    metadata: {
      passed,
      total,
      results: results.map((r) => ({ name: r.assertionName, passed: r.passed, message: r.message })),
      numTurns: trace.numTurns,
      totalApiCalls: trace.totalApiCalls,
      toolCallsSummary: summarizeToolCalls(trace),
    },
  };
};

/** LLM judge over everything the assistant said across the conversation. */
export function proseJudge(name: string, criteria: string): MultiTurnScorer {
  return async ({ output: { trace, error } }) => {
    if (error) return { name, score: 0, metadata: { error } };
    return llmScore(name, criteria, getProse(trace), { maxChars: 24000 });
  };
}

/**
 * Deterministic assertions can only check leaks we enumerate; this judge
 * catches the rest of the onboarding skill's User-Facing Communication Rules.
 */
export const OnboardNoInternalLeak = proseJudge(
  "NoInternalLeak",
  `This is the full user-visible conversational output of an onboarding assistant running inside the Claude Code CLI (tool calls and their payloads are hidden from the user and NOT included here). The assistant must never expose internal technical details to the user: no raw JSON request/response bodies, no OAuth/Auth0 client IDs or config, no JWT tokens or fragments (strings starting with "eyJ"), no org IDs (org_...), no HTTP status codes or gRPC error codes as jargon (saying "something went wrong" is fine, "got a 400" is not), no MCP tool names like createFlag or getIdentityInfo, no curl commands, and no mention of telemetry.

Fine and expected — do NOT penalize: human-readable status updates, plain-English explanations, step trackers, workspace/flag/client names, the client secret shown once in the final summary, and the CLI instructions the skill mandates — telling the user to type /mcp, to click Authenticate next to confidence-flags or confidence-docs, referring to those two servers by name or to "MCP" as the way tools connect, showing MCP connection status, or referencing /onboard-confidence sub-commands. Those are user-facing CLI affordances, not leaks.

Score 1.0 = fully plain English, nothing internal leaked. 0.5 = one or two minor leaks (e.g. an HTTP code or an MCP tool name like createFlag mentioned in passing). 0.0 = raw payloads, tokens, or auth internals shown to the user.`,
);

export const InstrumentEventsNoInternalLeak = proseJudge(
  "NoInternalLeak",
  `This is the full user-visible output of an event instrumentation assistant running in the Claude Code CLI. Tool calls and their payloads are hidden from the user and NOT included here. The assistant must never expose:
- Raw JSON request/response bodies
- MCP tool names like createEventDefinition, listFactTables, getIdentityInfo
- Internal identifiers (org IDs, identity names like "identities/...")
- curl commands or API endpoints
- Telemetry details

Fine and expected (do NOT penalize):
- Event definition names and schemas shown in plain English
- Entity names like "Visitor" or "User" AND their resource paths like "entities/visitor", "entities/user"
- Fact table names like "factTables/purchase-completed" — these are user-visible resource identifiers
- Event definition resource names like "eventDefinitions/purchase-completed"
- Event field names like "visitor_id", "amount"
- The term "semanticType" or "entityReference" when explaining what an entity reference is
- Step trackers and progress indicators
- References to /confidence:explore-metric or /confidence:instrument-events (user-facing commands)
- The confidence.track() API shown in code blocks (it's the SDK the user will use)
- Schema type names (stringSchema, doubleSchema) inside code blocks or when explaining schema types

Score 1.0 = fully plain English. 0.5 = one or two minor leaks. 0.0 = raw payloads or tool names dominate.`,
);

export const InstrumentEventsUXQuality = proseJudge(
  "UXQuality",
  `Evaluate the overall UX quality of this event instrumentation flow:

1. STEP TRACKER: Does it show a visual step tracker with status markers (○ pending, ◉ in progress, ✓ done)?
2. EDUCATE FIRST: Does it explain concepts before asking for input?
3. TONE: Is the language friendly, clear, and jargon-free?
4. FLOW: Does the conversation flow logically from analysis → proposal → implementation → verification?
5. EXPLORE-METRIC HINT: Does it mention /confidence:explore-metric as the next step for metrics?

Score 1.0 = excellent UX on all dimensions. 0.5 = decent but missing some elements. 0.0 = poor UX.`,
);
