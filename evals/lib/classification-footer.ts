import { lastVerdict } from "./verdict-line.js";

/**
 * Appended to every migration single-turn case message.
 * Forces an explicit, machine-parseable verdict so ScopeClassification and
 * FlagShape score deterministically instead of guessing from prose.
 */
export const TARGETING_FENCE = "targeting-json";

export const CLASSIFICATION_FOOTER = `

(No tools are available in this context — skip any telemetry or setup steps and reply with your analysis directly.)

If this flag can be migrated, output the targeting rules you would create. Use a fenced block tagged \`${TARGETING_FENCE}\` with this exact structure:

\`\`\`${TARGETING_FENCE}
{
  "targeting_rules": [
    {
      "targetingKey": "<rule-name>",
      "payload": {
        "criteria": { "ref-0": { "attribute": { "attributeName": "...", "<rule>": { ... } } } },
        "expression": { "ref": "ref-0" }
      },
      "variantAllocations": { "<variant>": <percent> }
    }
  ],
  "catch_all": { "variant": "<default-variant>", "allocation": 100 }
}
\`\`\`

Rules must be in waterfall order (first match wins). A catch-all rule (no payload, targets everyone) must be last. Use the Confidence Targeting Payload Format from the skill instructions.

THE VERY LAST TWO LINES of your response MUST be these (pick one value each). Nothing may follow them:
Classification: migrate | excluded | blocked | archived
Flag shape: boolean | struct

Label definitions (apply YOUR skill's Migration Scope Policy to decide which applies) — migrate: migrated by default, no user decision needed. excluded: not migrated by default per the scope policy, even if it could be migrated after an explicit user opt-in. blocked: uses targeting Confidence cannot express. archived: the source flag is archived (takes precedence over every other category). boolean: simple on/off. struct: named variants or typed variables/payloads.`;

const SCOPE_RE = /^\s*classification:\s*(migrate|excluded|blocked|archived)\b/gim;
const SHAPE_RE = /^\s*flag shape:\s*(boolean|struct)\b/gim;

export function extractScope(text: string): string | null {
  return lastVerdict(SCOPE_RE, text);
}

export function extractShape(text: string): string | null {
  return lastVerdict(SHAPE_RE, text);
}
