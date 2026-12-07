import Anthropic from "@anthropic-ai/sdk";
import type { AskAnswerDef, Scenario, Trace, ToolCall, ToolResult, TextBlock } from "./types.js";
import { loadSkillPrompt } from "../lib/skill-prompt.js";
import { EVAL_MODEL, createClient } from "../lib/model.js";
import { shortToolName } from "./mock-tools.js";

const MAX_TOOL_ROUNDS_PER_TURN = 20;

/** Default responses for one skill family's mocked tools, holding per-scenario state. */
export interface MockBackend {
  bash?: (command: string) => string;
  mcp: (shortName: string, input: Record<string, unknown>) => string;
}

export interface SkillHarness {
  preamble: string;
  tools: Anthropic.Tool[];
  createBackend: (scenario: Scenario) => MockBackend;
}

function scripted() {
  const used = new Map<unknown, number>();
  return (key: unknown, responses: string[]): string => {
    const idx = Math.min(used.get(key) ?? 0, responses.length - 1);
    used.set(key, idx + 1);
    return responses[idx];
  };
}

interface AskQuestion {
  question?: string;
  header?: string;
  options?: Array<{ label?: string }>;
}

function answerQuestions(input: Record<string, unknown>, askAnswers: AskAnswerDef[]): string {
  const questions = (input.questions as AskQuestion[]) || [];
  const answers = questions.map((q) => {
    const haystack = `${q.question ?? ""} ${q.header ?? ""} ${(q.options ?? []).map((o) => o.label ?? "").join(" ")}`;
    let answer = askAnswers.find((a) => new RegExp(a.match, "i").test(haystack))?.answer;
    if (answer === undefined) {
      answer = q.options?.[0]?.label ?? "yes";
      console.warn(`[mock] no scripted answer for question "${(q.question ?? "").slice(0, 80)}" — defaulting to "${answer}"`);
    }
    return `"${q.question ?? q.header}" → "${answer}"`;
  });
  return `User has answered the questions: ${answers.join(", ")}`;
}

/** Scripted scenario responses first, then the harness's defaults. */
function createDispatcher(scenario: Scenario, backend: MockBackend) {
  const next = scripted();
  return (name: string, input: Record<string, unknown>): string => {
    if (name === "AskUserQuestion") return answerQuestions(input, scenario.askAnswers);
    if (name === "Bash") {
      const command = (input.command as string) || "";
      const override = scenario.bashResponses.find((b) => new RegExp(b.match).test(command));
      if (override) return next(override, override.responses);
      return backend.bash ? backend.bash(command) : `Unknown tool: ${name}`;
    }
    const shortName = shortToolName(name);
    const override = scenario.toolResponses.find((t) => t.tool === shortName);
    if (override) return next(override, override.responses);
    return backend.mcp(shortName, input);
  };
}

export async function runConversation(scenario: Scenario, harness: SkillHarness): Promise<Trace> {
  const client = createClient();
  const systemPrompt =
    harness.preamble +
    scenario.skills.map((dir, i) => loadSkillPrompt(dir, i === 0 ? scenario.promptFiles : [])).join("\n\n---\n\n");
  const dispatch = createDispatcher(scenario, harness.createBackend(scenario));

  const messages: Anthropic.MessageParam[] = [];
  const toolCalls: ToolCall[] = [];
  const toolResults: ToolResult[] = [];
  const textBlocks: TextBlock[] = [];
  let position = 0;
  let totalApiCalls = 0;

  for (const userMessage of scenario.conversation) {
    messages.push({ role: "user", content: userMessage });

    for (let round = 0; round < MAX_TOOL_ROUNDS_PER_TURN; round++) {
      totalApiCalls++;
      const response = await client.messages.create({
        model: EVAL_MODEL,
        max_tokens: 8192,
        system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
        messages,
        tools: harness.tools,
      });
      messages.push({ role: "assistant", content: response.content });

      for (const block of response.content) {
        if (block.type === "text") textBlocks.push({ text: block.text, position: position++ });
        else if (block.type === "tool_use") {
          toolCalls.push({ name: block.name, input: block.input as Record<string, unknown>, id: block.id, position: position++ });
        }
      }
      if (response.stop_reason !== "tool_use") break;

      const toolResultBlocks: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        const text = dispatch(block.name, block.input as Record<string, unknown>);
        toolResults.push({ toolCallId: block.id, toolName: block.name, text, position: position++ });
        toolResultBlocks.push({ type: "tool_result", tool_use_id: block.id, content: text });
      }
      messages.push({ role: "user", content: toolResultBlocks });
      if (round === MAX_TOOL_ROUNDS_PER_TURN - 1) {
        console.warn(`[${scenario.name}] hit ${MAX_TOOL_ROUNDS_PER_TURN} tool rounds; moving to the next user turn`);
      }
    }
  }

  return { messages, toolCalls, toolResults, textBlocks, numTurns: scenario.conversation.length, totalApiCalls };
}
