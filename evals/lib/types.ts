export interface TaskOutput {
  raw_text: string;
}

export type Expected = Record<string, unknown>;

export interface Score {
  name: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface ScorerArgs {
  output: TaskOutput;
  expected: Expected;
  metadata: { name: string; description?: string; tags: string[] };
}

export type Scorer = (args: ScorerArgs) => Score | Promise<Score>;
