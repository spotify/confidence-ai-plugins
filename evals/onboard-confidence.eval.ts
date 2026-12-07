import { defineSingleTurnEval, withContext } from "./lib/single-turn.js";
import { ONBOARD_FOOTER } from "./lib/onboard-footer.js";
import { ResponseContent, NoInternalLeak } from "./lib/scorers/content.js";
import { NextStep, OnboardCommunication, OnboardEducateFirst, OnboardStepTracker } from "./lib/scorers/onboard.js";

defineSingleTurnEval<{ user_message: string; context?: string }>({
  skill: "onboard-confidence",
  cases: "onboard",
  experiment: "onboard-single-turn-v1",
  evalType: "single_turn",
  buildMessage: (input) => withContext(null, input.context, input.user_message) + ONBOARD_FOOTER,
  scores: [NextStep, ResponseContent, NoInternalLeak, OnboardCommunication, OnboardEducateFirst, OnboardStepTracker],
});
