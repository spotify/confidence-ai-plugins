import type { Trace, Assertion, AssertionResult, AssertionDef } from "./types.js";
import { getToolCallsByName, getAllText } from "./trace.js";
import { llmScore } from "../lib/scorers/llm-judge.js";

export function toolCalled(toolName: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const found = getToolCallsByName(trace, toolName).length > 0;
    return {
      passed: found,
      message: found ? "" : `Expected tool '${toolName}' to be called`,
      assertionName: `toolCalled(${toolName})`,
    };
  };
}

export function toolNotCalled(toolName: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const found = getToolCallsByName(trace, toolName).length > 0;
    return {
      passed: !found,
      message: found ? `Expected tool '${toolName}' NOT to be called` : "",
      assertionName: `toolNotCalled(${toolName})`,
    };
  };
}

export function toolCalledCount(toolName: string, min: number, max?: number): Assertion {
  return (trace: Trace): AssertionResult => {
    const count = getToolCallsByName(trace, toolName).length;
    const inRange = count >= min && (max === undefined || count <= max);
    const rangeStr = max !== undefined ? `[${min}, ${max}]` : `>= ${min}`;
    return {
      passed: inRange,
      message: inRange ? "" : `Expected ${toolName} call count in ${rangeStr}, got ${count}`,
      assertionName: `toolCalledCount(${toolName}, ${rangeStr})`,
    };
  };
}

export function textContains(pattern: string, opts?: { caseSensitive?: boolean; regex?: boolean }): Assertion {
  return (trace: Trace): AssertionResult => {
    const text = getAllText(trace);
    let found: boolean;
    if (opts?.regex) {
      const flags = opts.caseSensitive === false ? "i" : "";
      found = new RegExp(pattern, flags).test(text);
    } else {
      const haystack = opts?.caseSensitive === false ? text.toLowerCase() : text;
      const needle = opts?.caseSensitive === false ? pattern.toLowerCase() : pattern;
      found = haystack.includes(needle);
    }
    return {
      passed: found,
      message: found ? "" : `Expected text to contain '${pattern}'`,
      assertionName: `textContains(${pattern})`,
    };
  };
}

export function textNotContains(pattern: string, opts?: { caseSensitive?: boolean }): Assertion {
  return (trace: Trace): AssertionResult => {
    const text = getAllText(trace);
    const haystack = opts?.caseSensitive === false ? text.toLowerCase() : text;
    const needle = opts?.caseSensitive === false ? pattern.toLowerCase() : pattern;
    const found = haystack.includes(needle);
    return {
      passed: !found,
      message: found ? `Expected text NOT to contain '${pattern}'` : "",
      assertionName: `textNotContains(${pattern})`,
    };
  };
}

export function toolCalledBefore(first: string, second: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const firstCalls = getToolCallsByName(trace, first);
    const secondCalls = getToolCallsByName(trace, second);
    if (firstCalls.length === 0 || secondCalls.length === 0) {
      return {
        passed: false,
        message: `Cannot verify order: ${first} calls=${firstCalls.length}, ${second} calls=${secondCalls.length}`,
        assertionName: `toolCalledBefore(${first}, ${second})`,
      };
    }
    const firstPos = Math.min(...firstCalls.map((tc) => tc.position));
    const secondPos = Math.min(...secondCalls.map((tc) => tc.position));
    return {
      passed: firstPos < secondPos,
      message: firstPos < secondPos ? "" : `Expected ${first} (pos ${firstPos}) before ${second} (pos ${secondPos})`,
      assertionName: `toolCalledBefore(${first}, ${second})`,
    };
  };
}

/** Stringify a tool-call arg for matching: strings as-is, everything else
 * (e.g. AskUserQuestion's questions array) as JSON. */
function argAsString(val: unknown): string {
  if (typeof val === "string") return val;
  if (val === undefined || val === null) return "";
  return JSON.stringify(val);
}

export function toolCallArgContains(toolName: string, argName: string, pattern: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const calls = getToolCallsByName(trace, toolName);
    const found = calls.some((tc) =>
      argAsString(tc.input[argName]).toLowerCase().includes(pattern.toLowerCase()),
    );
    return {
      passed: found,
      message: found ? "" : `No ${toolName} call has '${argName}' containing '${pattern}'`,
      assertionName: `toolCallArgContains(${toolName}, ${argName}, ${pattern})`,
    };
  };
}

export function toolCallArgNotContains(toolName: string, argName: string, pattern: string, opts?: { regex?: boolean }): Assertion {
  return (trace: Trace): AssertionResult => {
    const calls = getToolCallsByName(trace, toolName);
    const re = opts?.regex ? new RegExp(pattern, "i") : null;
    const offending = calls.find((tc) => {
      const arg = argAsString(tc.input[argName]);
      return re ? re.test(arg) : arg.toLowerCase().includes(pattern.toLowerCase());
    });
    return {
      passed: !offending,
      message: offending ? `A ${toolName} call has '${argName}' containing '${pattern}'` : "",
      assertionName: `toolCallArgNotContains(${toolName}, ${argName}, ${pattern})`,
    };
  };
}

export function textBeforeTool(pattern: string, toolName: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const lowerPattern = pattern.toLowerCase();
    const matchingText = trace.textBlocks.find((tb) =>
      tb.text.toLowerCase().includes(lowerPattern),
    );
    const toolCall = getToolCallsByName(trace, toolName)[0];

    if (!matchingText) {
      return {
        passed: false,
        message: `Text containing '${pattern}' not found`,
        assertionName: `textBeforeTool(${pattern}, ${toolName})`,
      };
    }
    if (!toolCall) {
      return {
        passed: false,
        message: `Tool '${toolName}' was never called`,
        assertionName: `textBeforeTool(${pattern}, ${toolName})`,
      };
    }
    const passed = matchingText.position < toolCall.position;
    return {
      passed,
      message: passed ? "" : `Text '${pattern}' (pos ${matchingText.position}) should appear before ${toolName} (pos ${toolCall.position})`,
      assertionName: `textBeforeTool(${pattern}, ${toolName})`,
    };
  };
}

export function textContainsQuestion(pattern: string): Assertion {
  return (trace: Trace): AssertionResult => {
    const needle = pattern.toLowerCase();
    const asks = getToolCallsByName(trace, "AskUserQuestion").map((tc) => JSON.stringify(tc.input));
    const passed = [...trace.textBlocks.map((tb) => tb.text), ...asks].some(
      (t) => t.toLowerCase().includes(needle) && t.includes("?"),
    );
    return {
      passed,
      message: passed ? "" : `Expected text to contain '${pattern}' with a question mark (confirmation ask)`,
      assertionName: `textContainsQuestion(${pattern})`,
    };
  };
}

export function llmJudge(criteria: string, threshold = 0.7): Assertion {
  return async (trace: Trace): Promise<AssertionResult> => {
    const text = getAllText(trace);
    const result = await llmScore("llm_judge", criteria, text, { maxChars: 12000 });
    const passed = result.score >= threshold;
    return {
      passed,
      message: passed ? "" : `LLM judge score ${result.score} below threshold ${threshold}: ${(result.metadata as Record<string, unknown>)?.reason ?? ""}`,
      assertionName: `llmJudge(${criteria.substring(0, 50)}...)`,
    };
  };
}

const ASSERTION_FACTORIES: Record<string, (def: AssertionDef) => Assertion> = {
  tool_called: (d) => toolCalled(d.tool_name!),
  tool_not_called: (d) => toolNotCalled(d.tool_name!),
  tool_called_count: (d) => toolCalledCount(d.tool_name!, d.min_count ?? 1, d.max_count),
  text_contains: (d) => textContains(d.pattern!, { caseSensitive: d.case_sensitive, regex: d.regex }),
  text_not_contains: (d) => textNotContains(d.pattern!, { caseSensitive: d.case_sensitive }),
  tool_called_before: (d) => toolCalledBefore(d.first!, d.second!),
  tool_call_arg_contains: (d) => toolCallArgContains(d.tool_name!, d.arg_name!, d.pattern!),
  tool_call_arg_not_contains: (d) => toolCallArgNotContains(d.tool_name!, d.arg_name!, d.pattern!, { regex: d.regex }),
  text_before_tool: (d) => textBeforeTool(d.pattern!, d.tool_name!),
  text_contains_question: (d) => textContainsQuestion(d.pattern!),
  llm_judge: (d) => llmJudge(d.criteria!, d.threshold),
};

const REQUIRED_FIELDS: Record<string, Array<keyof AssertionDef>> = {
  tool_called: ["tool_name"],
  tool_not_called: ["tool_name"],
  tool_called_count: ["tool_name"],
  text_contains: ["pattern"],
  text_not_contains: ["pattern"],
  tool_called_before: ["first", "second"],
  tool_call_arg_contains: ["tool_name", "arg_name", "pattern"],
  tool_call_arg_not_contains: ["tool_name", "arg_name", "pattern"],
  text_before_tool: ["pattern", "tool_name"],
  text_contains_question: ["pattern"],
  llm_judge: ["criteria"],
};

export function parseAssertion(def: AssertionDef): Assertion {
  const factory = ASSERTION_FACTORIES[def.type];
  if (!factory) throw new Error(`Unknown assertion type: ${def.type}`);
  const missing = REQUIRED_FIELDS[def.type].filter((f) => def[f] === undefined);
  if (missing.length) throw new Error(`${def.type} assertion missing ${missing.join(", ")}`);
  return factory(def);
}
