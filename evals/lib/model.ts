import type Anthropic from "@anthropic-ai/sdk";

export const EVAL_MODEL = process.env.EVAL_MODEL || "claude-sonnet-4-6";

export const BRAINTRUST_PROJECT = "confidence-ai-plugins";
export const BRAINTRUST_PROJECT_ID = "c78b488e-050d-4299-8442-c081455a3ac2";

/** Visible text of a response; thinking only when there is no text at all. */
export function responseText(content: Anthropic.ContentBlock[]): string {
  const text = content.map((b) => (b.type === "text" ? b.text : "")).join("");
  if (text) return text;
  return content.map((b) => (b.type === "thinking" ? b.thinking : "")).join("");
}
