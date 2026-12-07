import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { parse } from "yaml";

interface CaseFile<Input> {
  name: string;
  description?: string;
  tags?: string[];
  input: Input;
  expected?: Record<string, unknown>;
}

/** Parsed contents of every YAML file under `evals/cases/<dir>/`. */
export function readCaseFiles<T>(dir: string): T[] {
  const casesDir = join(process.cwd(), "evals", "cases", dir);
  return readdirSync(casesDir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .map((f) => parse(readFileSync(join(casesDir, f), "utf-8")) as T);
}

/** Every single-turn case under `evals/cases/<dir>/` as a Braintrust dataset row. */
export function loadCases<Input>(dir: string) {
  return readCaseFiles<CaseFile<Input>>(dir).map((c) => ({
    input: c.input,
    expected: c.expected ?? {},
    metadata: { name: c.name, description: c.description, tags: c.tags ?? [] },
  }));
}
