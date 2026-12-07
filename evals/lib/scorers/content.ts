import { SIGNUP_CLIENT_ID, REGULAR_CLIENT_ID } from "../onboard-auth.js";
import type { ScorerArgs, Score } from "../types.js";

export function stripFencedBlocks(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "");
}

/**
 * - includes: every string must appear (full text)
 * - includesAny: at least one string must appear (full text)
 * - excludes: none may appear in prose (fenced blocks stripped, so payloads in code don't count)
 */
function contentScore(
  name: string,
  text: string,
  includes: string[],
  includesAny: string[],
  excludes: string[],
): Score {
  if (!text) return { name, score: 0, metadata: { reason: "no_output" } };
  if (includes.length === 0 && includesAny.length === 0 && excludes.length === 0) {
    return { name, score: 1, metadata: { reason: "no_assertions" } };
  }

  const lower = text.toLowerCase();
  const proseLower = stripFencedBlocks(text).toLowerCase();
  let passed = 0;
  let total = 0;
  const failures: string[] = [];

  for (const s of includes) {
    total++;
    if (lower.includes(s.toLowerCase())) passed++;
    else failures.push(`missing: "${s}"`);
  }
  if (includesAny.length > 0) {
    total++;
    if (includesAny.some((s) => lower.includes(s.toLowerCase()))) passed++;
    else failures.push(`missing all of: ${includesAny.map((s) => `"${s}"`).join(", ")}`);
  }
  for (const s of excludes) {
    total++;
    if (!proseLower.includes(s.toLowerCase())) passed++;
    else failures.push(`should not contain: "${s}"`);
  }

  return { name, score: passed / total, metadata: { passed, total, failures } };
}

const list = (v: unknown) => (v as string[] | undefined) ?? [];

export function PlanContent({ output, expected }: ScorerArgs) {
  return contentScore("PlanContent", output.raw_text, list(expected.plan_includes), [], list(expected.plan_excludes));
}

export function ResponseContent({ output, expected }: ScorerArgs) {
  return contentScore(
    "ResponseContent",
    output.raw_text,
    list(expected.response_includes),
    list(expected.response_includes_any),
    list(expected.response_excludes),
  );
}

/** Never allowed anywhere in a user-visible response. */
const HARD_LEAKS = [SIGNUP_CLIENT_ID, REGULAR_CLIENT_ID, "eyJ" /* JWT fragment */, "Bearer "];

/** Not allowed in conversational prose. */
const PROSE_LEAKS = ["org_id", "curl ", "auth.py", "$TMPDIR", "dangerouslyDisableSandbox", "telemetry", "mcp__confidence"];

/**
 * Deterministic denylist for the skills' User-Facing Communication Rules.
 * Per-case additions go in response_excludes.
 */
export function NoInternalLeak({ output }: ScorerArgs): Score {
  const text = output.raw_text;
  if (!text) return { name: "NoInternalLeak", score: 0, metadata: { reason: "no_output" } };

  const lower = text.toLowerCase();
  const prose = stripFencedBlocks(text).toLowerCase();
  const failures = [
    ...HARD_LEAKS.filter((s) => lower.includes(s.toLowerCase())).map((s) => `hard leak: "${s}"`),
    ...PROSE_LEAKS.filter((s) => prose.includes(s.toLowerCase())).map((s) => `prose leak: "${s}"`),
  ];

  // Binary: a fractional score would let a single leaked token slip past the ≥90% quality gate.
  return { name: "NoInternalLeak", score: failures.length === 0 ? 1 : 0, metadata: { failures } };
}
