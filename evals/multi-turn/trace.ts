import type { Trace, ToolCall } from "./types.js";
import { shortToolName } from "./mock-tools.js";

/** Matches full (`mcp__confidence_flags__createFlag`) or short (`createFlag`) names. */
export function getToolCallsByName(trace: Trace, name: string): ToolCall[] {
  const short = shortToolName(name);
  return trace.toolCalls.filter((tc) => shortToolName(tc.name) === short);
}

/** The assistant's prose, without tool calls. */
export function getProse(trace: Trace): string {
  return trace.textBlocks.map((tb) => tb.text).join("\n\n");
}

/** Everything the user sees: prose plus AskUserQuestion questions and option labels. */
export function getAllText(trace: Trace): string {
  const askText = getToolCallsByName(trace, "AskUserQuestion").map((tc) => JSON.stringify(tc.input));
  return [...trace.textBlocks.map((tb) => tb.text), ...askText].join("\n");
}
