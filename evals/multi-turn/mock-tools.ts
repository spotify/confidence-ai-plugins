import type Anthropic from "@anthropic-ai/sdk";

const MCP_PREFIX = /^mcp__confidence_(flags|docs)__/;

/** "mcp__confidence_flags__createFlag" → "createFlag" (the name scenarios and mocks use). */
export function shortToolName(name: string): string {
  return name.replace(MCP_PREFIX, "");
}

export function flagsTool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[] = [],
): Anthropic.Tool {
  return { name: `mcp__confidence_flags__${name}`, description, input_schema: { type: "object", properties, required } };
}

export function docsTool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[] = [],
): Anthropic.Tool {
  return { name: `mcp__confidence_docs__${name}`, description, input_schema: { type: "object", properties, required } };
}

export const BASH_TOOL: Anthropic.Tool = {
  name: "Bash",
  description: "Executes a bash command and returns its output.",
  input_schema: {
    type: "object",
    properties: {
      command: { type: "string", description: "The command to execute" },
      description: { type: "string", description: "Description of what this command does" },
      dangerouslyDisableSandbox: { type: "boolean", description: "Run outside the sandbox" },
      timeout: { type: "number", description: "Timeout in milliseconds" },
      run_in_background: { type: "boolean", description: "Run in the background" },
    },
    required: ["command"],
  },
};

export const ASK_USER_QUESTION_TOOL: Anthropic.Tool = {
  name: "AskUserQuestion",
  description:
    "Ask the user one or more multiple-choice questions. Presents options as selectable items and returns the user's selections.",
  input_schema: {
    type: "object",
    properties: {
      questions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            question: { type: "string", description: "The complete question to ask" },
            header: { type: "string", description: "Short label (max 12 chars)" },
            options: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string", description: "Display text of the choice" },
                  description: { type: "string", description: "What this option means" },
                },
                required: ["label"],
              },
            },
            multiSelect: { type: "boolean" },
          },
          required: ["question", "header", "options"],
        },
      },
    },
    required: ["questions"],
  },
};

/** Tool list with later definitions of a name dropped, so the API never sees duplicates. */
export function uniqueTools(...groups: Anthropic.Tool[][]): Anthropic.Tool[] {
  const seen = new Set<string>();
  return groups.flat().filter((t) => !seen.has(t.name) && seen.add(t.name));
}
