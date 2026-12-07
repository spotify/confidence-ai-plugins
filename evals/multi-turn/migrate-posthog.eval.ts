import { defineMultiTurnEval } from "./define.js";
import { migrationHarness } from "./harnesses/migration.js";

defineMultiTurnEval({ skill: "migrate-posthog", cases: "posthog", experiment: "posthog-multi-turn-v1", harness: migrationHarness });
