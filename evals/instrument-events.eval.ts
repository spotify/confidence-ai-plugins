import { defineSingleTurnEval, withContext } from "./lib/single-turn.js";
import {
  EntityReferenceRequired,
  ValidEventName,
  NoMetricCalculation,
  HintExploreMetric,
  DomainRelevance,
  EntityRefOnCorrectField,
} from "./lib/scorers/instrument-events.js";
import { Tone, Visualization, EducateFirst } from "./lib/scorers/llm-judge.js";
import { ResponseContent, NoInternalLeak } from "./lib/scorers/content.js";

defineSingleTurnEval<{ user_message: string; context?: string }>({
  skill: "instrument-events",
  cases: "instrument-events",
  experiment: "instrument-events-v1",
  evalType: "single_turn",
  buildMessage: (input) =>
    withContext("Context (from prior tool calls and project analysis)", input.context, input.user_message),
  scores: [
    EntityReferenceRequired,
    ValidEventName,
    NoMetricCalculation,
    HintExploreMetric,
    DomainRelevance,
    EntityRefOnCorrectField,
    ResponseContent,
    NoInternalLeak,
    Tone,
    Visualization,
    EducateFirst,
  ],
});
