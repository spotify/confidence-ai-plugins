import { defineMultiTurnEval } from "./define.js";
import { migrationHarness } from "./harnesses/migration.js";

defineMultiTurnEval({ skill: "migrate-statsig", cases: "statsig", experiment: "statsig-multi-turn-v1", harness: migrationHarness });
