import { defineSingleTurnEval, withContext } from "./lib/single-turn.js";
import {
  ValidExplorerURL,
  CorrectKindMapping,
  ExposureTableEntityMatch,
  ExplainsNoFactTable,
} from "./lib/scorers/explore-metric.js";
import { Tone } from "./lib/scorers/llm-judge.js";
import { NoInternalLeak } from "./lib/scorers/content.js";

defineSingleTurnEval<{ user_message: string; context?: string }>({
  skill: "explore-metric",
  cases: "explore-metric",
  experiment: "explore-metric-v1",
  evalType: "single_turn",
  buildMessage: (input) => withContext("Context (from prior MCP tool calls)", input.context, input.user_message),
  scores: [ValidExplorerURL, CorrectKindMapping, ExposureTableEntityMatch, ExplainsNoFactTable, NoInternalLeak, Tone],
});
