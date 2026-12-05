export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Clues that a text is of one kind. Both patterns need the g flag. */
export interface TopicClues {
  /** Words that nearly settle it on their own: "fever", "请假". */
  strong: RegExp;
  /** Words that only count together: "dinner", "加班". */
  weak: RegExp;
}

function distinct(text: string, re: RegExp): number {
  return new Set([...text.matchAll(re)].map((m) => m[0].toLowerCase())).size;
}

/**
 * The kind of text, or null when the guess is not safe. A strong clue counts
 * two, a weak one one, each different word once. It takes 3 points and a clear
 * lead over the runner-up, so a lone "加班" or "dinner" decides nothing.
 */
export function guessTopic<T extends TopicClues>(text: string, topics: readonly T[]): T | null {
  const scored = topics
    .map((t) => ({ t, n: 2 * distinct(text, t.strong) + distinct(text, t.weak) }))
    .sort((a, b) => b.n - a.n);
  const [best, next] = scored;
  if (!best || best.n < 3 || (next && next.n >= best.n)) return null;
  return best.t;
}

/** Pick `count` items keeping their original order. */
export function pickInOrder<T>(items: readonly T[], count: number, shuffle: (xs: T[]) => T[]): T[] {
  if (count >= items.length) return items.slice();
  const chosen = new Set(shuffle(items.slice()).slice(0, count));
  return items.filter((x) => chosen.has(x));
}
