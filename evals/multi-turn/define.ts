import { Eval } from "braintrust";
import { BRAINTRUST_PROJECT, BRAINTRUST_PROJECT_ID, EVAL_MODEL } from "../lib/model.js";
import { loadMultiTurnScenarios } from "./loader.js";
import { runConversation, type SkillHarness } from "./driver.js";
import { AssertionsPassed, type MultiTurnScorer, type TaskOutput } from "./scores.js";
import type { Scenario } from "./types.js";

/** Scripted conversations from `cases/multi-turn/<cases>/` against `harness`'s mocked tools. */
export function defineMultiTurnEval(opts: {
  skill: string;
  cases: string;
  experiment: string;
  harness: SkillHarness;
  extraScores?: MultiTurnScorer[];
}) {
  Eval(BRAINTRUST_PROJECT, {
    projectId: BRAINTRUST_PROJECT_ID,
    experimentName: opts.experiment,
    baseExperimentName: opts.experiment,
    maxConcurrency: 2,
    metadata: { model: EVAL_MODEL, skill: opts.skill, eval_type: "multi_turn" },
    data: () =>
      loadMultiTurnScenarios(opts.cases).map((s) => ({
        input: s,
        expected: { assertionCount: s.assertions.length },
        metadata: { name: s.name, description: s.description, tags: s.tags },
      })),
    task: async (input: Scenario): Promise<TaskOutput> => {
      try {
        return { trace: await runConversation(input, opts.harness) };
      } catch (e) {
        console.error(`[${input.name}] Error:`, e);
        const trace = { messages: [], toolCalls: [], toolResults: [], textBlocks: [], numTurns: 0, totalApiCalls: 0 };
        return { trace, error: (e as Error).message };
      }
    },
    scores: [AssertionsPassed, ...(opts.extraScores ?? [])].map((scorer) => (args) =>
      scorer({ input: args.input as Scenario, output: args.output as TaskOutput }),
    ),
  });
}
