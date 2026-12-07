import { defineMultiTurnEval } from "./define.js";
import { migrationHarness } from "./harnesses/migration.js";

defineMultiTurnEval({ skill: "migrate-optimizely", cases: "optimizely", experiment: "optimizely-multi-turn-v1", harness: migrationHarness });
