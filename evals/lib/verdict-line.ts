/** Value captured by the last match of a global, multiline verdict regex. */
export function lastVerdict(re: RegExp, text: string): string | null {
  let last: string | null = null;
  for (const m of text.matchAll(re)) last = m[1].toLowerCase();
  return last;
}
