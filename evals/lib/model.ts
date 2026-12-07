import Anthropic from "@anthropic-ai/sdk";

export const EVAL_MODEL = process.env.EVAL_MODEL || "claude-sonnet-4-6";

/**
 * The client every eval, judge and driver uses. Through Hendrix (run.sh sets
 * EVAL_GATEWAY=hendrix) it sends the key and API version the 0.x SDK sent, because
 * nobody has checked that the gateway accepts SDK 1.x's `Authorization: Bearer`
 * and `anthropic-version: 2026-10-21`.
 */
export function createClient(): Anthropic {
  if (process.env.EVAL_GATEWAY !== "hendrix") return new Anthropic();
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return new Anthropic({
    apiKey,
    defaultHeaders: { "X-Api-Key": apiKey, Authorization: null, "anthropic-version": "2023-06-01" },
  });
}

export const BRAINTRUST_PROJECT = "confidence-ai-plugins";
export const BRAINTRUST_PROJECT_ID = "c78b488e-050d-4299-8442-c081455a3ac2";

/** Visible text of a response; thinking only when there is no text at all. */
export function responseText(content: Anthropic.ContentBlock[]): string {
  const text = content.map((b) => (b.type === "text" ? b.text : "")).join("");
  if (text) return text;
  return content.map((b) => (b.type === "thinking" ? b.thinking : "")).join("");
}
