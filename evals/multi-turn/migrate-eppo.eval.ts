import { defineMultiTurnEval } from "./define.js";
import { migrationHarness } from "./harnesses/migration.js";

defineMultiTurnEval({ skill: "migrate-eppo", cases: "eppo", experiment: "eppo-multi-turn-v1", harness: migrationHarness });
