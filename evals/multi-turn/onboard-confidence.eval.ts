import { defineMultiTurnEval } from "./define.js";
import { onboardHarness } from "./harnesses/onboard.js";
import { OnboardNoInternalLeak } from "./scores.js";

defineMultiTurnEval({
  skill: "onboard-confidence",
  cases: "onboard",
  experiment: "onboard-multi-turn-v1",
  harness: onboardHarness,
  extraScores: [OnboardNoInternalLeak],
});
