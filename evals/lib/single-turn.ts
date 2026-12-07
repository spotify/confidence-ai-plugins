import { Eval } from "braintrust";
import Anthropic from "@anthropic-ai/sdk";
import { loadCases } from "./loader.js";
import { loadSkillPrompt } from "./skill-prompt.js";
import { BRAINTRUST_PROJECT, BRAINTRUST_PROJECT_ID, EVAL_MODEL, responseText } from "./model.js";
import type { Expected, Scorer, ScorerArgs, TaskOutput } from "./types.js";

/** One skill answering one case message with no tools; `scores` grade the reply. */
export function defineSingleTurnEval<Input extends { user_message: string }>(opts: {
  skill: string;
  cases: string;
  experiment: string;
  evalType: string;
  buildMessage: (input: Input) => string;
  scores: Scorer[];
}) {
  const client = new Anthropic();
  const systemPrompt = loadSkillPrompt(opts.skill);

  Eval(BRAINTRUST_PROJECT, {
    projectId: BRAINTRUST_PROJECT_ID,
    experimentName: opts.experiment,
    baseExperimentName: opts.experiment,
    maxConcurrency: 3,
    metadata: { model: EVAL_MODEL, skill: opts.skill, eval_type: opts.evalType },
    data: () => loadCases<Input>(opts.cases),
    task: async (input: Input, hooks): Promise<TaskOutput> => {
      try {
        const response = await client.messages.create({
          model: EVAL_MODEL,
          max_tokens: 8192,
          system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: opts.buildMessage(input) }],
        });
        return { raw_text: responseText(response.content) };
      } catch (e) {
        console.error(`[${opts.skill} ${hooks.metadata.name}] API error:`, e);
        return { raw_text: "" };
      }
    },
    scores: opts.scores.map((scorer) => (args: Record<string, unknown>) =>
      scorer({
        output: args.output as TaskOutput,
        expected: (args.expected ?? {}) as Expected,
        metadata: args.metadata as ScorerArgs["metadata"],
      }),
    ),
  });
}

/** Optional prior-state block placed before the case message. */
export function withContext(label: string | null, context: string | undefined, message: string): string {
  if (!context) return message;
  return label ? `\n\n${label}:\n${context.trim()}\n\n${message}` : `${context.trim()}\n\n${message}`;
}
