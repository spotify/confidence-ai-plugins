import { defineSingleTurnEval } from "./single-turn.js";
import { CLASSIFICATION_FOOTER } from "./classification-footer.js";
import { ScopeClassification, FlagShape } from "./scorers/scope.js";
import { PlanContent } from "./scorers/content.js";
import { NamingRules } from "./scorers/naming.js";
import { Tone, Visualization, Communication, EducateFirst } from "./scorers/llm-judge.js";
import { TargetingResolution } from "./scorers/targeting-resolution.js";

/** Single-turn eval of a migrate-<platform> skill classifying one source flag. */
export function defineMigrationEval(platform: string) {
  defineSingleTurnEval<{ user_message: string; flag: Record<string, unknown> }>({
    skill: `migrate-${platform}`,
    cases: platform,
    experiment: `${platform}-full-skill-v1`,
    evalType: "full_skill",
    buildMessage: (input) =>
      `${input.user_message}\n\nFlag definition:\n${JSON.stringify(input.flag, null, 2)}${CLASSIFICATION_FOOTER}`,
    scores: [
      ScopeClassification,
      FlagShape,
      PlanContent,
      NamingRules,
      Tone,
      Visualization,
      Communication,
      EducateFirst,
      TargetingResolution,
    ],
  });
}
