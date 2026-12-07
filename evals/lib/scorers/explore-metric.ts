import type { ScorerArgs, Score } from "../types.js";
import { llmScore } from "./llm-judge.js";

const EXPLORER_URL_RE = /https:\/\/app\.confidence\.spotify\.com\/metrics\/explorer\?[^\s)]+/;
const VALID_KINDS = ["conversion", "consumption", "average", "ratio", "ctr"];
const VALID_AGGS = ["count", "countDistinct", "approxCountDistinct", "sum", "avg", "min", "max"];

/** The Metric Explorer URL has encoded resource names and every required parameter. */
export function ValidExplorerURL({ output }: ScorerArgs): Score {
  const text = output.raw_text;
  if (!text) return { name: "ValidExplorerURL", score: 0, metadata: { reason: "no_output" } };

  // The skill may wrap a long URL with `&` at line starts.
  const urlMatch = text.match(EXPLORER_URL_RE) ?? text.replace(/\n\s*&/g, "&").match(EXPLORER_URL_RE);
  if (!urlMatch) {
    const hasBase = /app\.confidence\.spotify\.com\/metrics\/explorer/i.test(text);
    const hasFactTable = /factTable=factTables/i.test(text);
    if (hasBase && hasFactTable) {
      return { name: "ValidExplorerURL", score: 0.5, metadata: { reason: "url_found_but_unparseable" } };
    }
    return { name: "ValidExplorerURL", score: 0, metadata: { reason: "no_explorer_url_found" } };
  }

  const url = urlMatch[0];
  const failures: string[] = [];

  if (/factTable=factTables\/[^&%]/.test(url)) failures.push("factTable_not_encoded");
  if (/entity=entities\/[^&%]/.test(url)) failures.push("entity_not_encoded");
  if (/exposure=exposureTables\/[^&%]/.test(url)) failures.push("exposure_not_encoded");

  const params = new URLSearchParams(url.split("?")[1] ?? "");
  for (const required of ["factTable", "entity", "kind", "agg"]) {
    if (!params.has(required)) failures.push(`missing_${required}`);
  }

  const kind = params.get("kind");
  if (kind && !VALID_KINDS.includes(kind)) failures.push(`invalid_kind: ${kind}`);
  const agg = params.get("agg");
  if (agg && !VALID_AGGS.includes(agg)) failures.push(`invalid_agg: ${agg}`);

  return {
    name: "ValidExplorerURL",
    score: Math.max(0, 1 - failures.length * 0.2),
    metadata: { url: url.slice(0, 200), failures },
  };
}

export function CorrectKindMapping({ output, expected }: ScorerArgs) {
  const expectedKind = expected.expected_kind as string | undefined;
  if (!expectedKind) return { name: "CorrectKindMapping", score: 1, metadata: { reason: "no_expected_kind" } };

  const text = output.raw_text;
  if (!text) return { name: "CorrectKindMapping", score: 0, metadata: { reason: "no_output" } };

  const urlKindMatch = text.match(/kind=([a-z]+)/);
  const proseKindMatch = text.match(/[Kk]ind:\s*([a-z]+)/);
  const actualKind = urlKindMatch?.[1] || proseKindMatch?.[1] || "";

  const matched = actualKind === expectedKind;
  return {
    name: "CorrectKindMapping",
    score: matched ? 1 : 0,
    metadata: { expected: expectedKind, actual: actualKind || "not_found" },
  };
}

export function ExposureTableEntityMatch({ output, expected }: ScorerArgs) {
  const expectedExposure = expected.expected_exposure as string | undefined;
  if (!expectedExposure) return { name: "ExposureTableEntityMatch", score: 1, metadata: { reason: "no_expected" } };

  const text = output.raw_text;
  if (!text) return { name: "ExposureTableEntityMatch", score: 0, metadata: { reason: "no_output" } };

  const match = text.match(/exposure=([^&\s]+)/);
  if (!match) {
    return { name: "ExposureTableEntityMatch", score: 0, metadata: { reason: "no_exposure_in_url" } };
  }

  const actualExposure = decodeURIComponent(match[1]);
  const matched = actualExposure === expectedExposure;

  return {
    name: "ExposureTableEntityMatch",
    score: matched ? 1 : 0,
    metadata: { expected: expectedExposure, actual: actualExposure },
  };
}

/**
 * LLM judge: when no fact table exists, the response must explain
 * why and suggest a fix (missing entity reference or auto-creation
 * not enabled).
 */
export function ExplainsNoFactTable({ output, metadata }: ScorerArgs) {
  if (!metadata.tags.includes("diagnostics")) {
    return { name: "ExplainsNoFactTable", score: 1, metadata: { reason: "not_applicable" } };
  }
  return llmScore(
    "ExplainsNoFactTable",
    `The user asked to explore a metric for an event, but no fact table exists for that event. The assistant must explain WHY — not just say "not found."

Valid explanations:
- The event definition is missing an entity reference (semanticType.entityReference) which is required for auto fact table creation
- Auto fact table creation may not be enabled for this account
- The event definition doesn't exist at all

The assistant should also suggest a fix — how to add an entity reference, or how to create a fact table manually.

Score 1.0 = clear explanation of root cause + actionable fix. 0.5 = mentions the issue but no clear fix. 0.0 = just says "not found" or gives no explanation.`,
    output.raw_text,
  );
}
