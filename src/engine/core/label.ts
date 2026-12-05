// The ingredient list: which tells a flavoring added, most first, as a food
// label orders what went in. Counts are what the result has beyond the text it
// started from, so a dash the writer typed is not counted as ours.

/** A tell the label can list, and the patterns that find it. All must be global. */
export interface TellSpec {
  id: string;
  res: readonly RegExp[];
}

export interface Ingredient {
  id: string;
  count: number;
}

export interface Ingredients {
  /** Added tells, the most first; ties keep the order of the spec list. */
  items: Ingredient[];
  /** Share of the result that is the writer's own text, 0 to 1. */
  original: number;
  /** Length of the result in counted units: Han characters, or words. */
  size: number;
}

const tally = (text: string, res: readonly RegExp[]) =>
  res.reduce((n, re) => n + (text.match(re)?.length ?? 0), 0);

/** A global copy of a pattern, for patterns the scorer only tests once. */
export const everywhere = (re: RegExp) => (re.global ? re : new RegExp(re.source, `${re.flags}g`));

export function ingredients(
  specs: readonly TellSpec[],
  measure: (text: string) => number,
  before: string,
  after: string,
): Ingredients {
  const items = specs
    .map((s, i) => ({
      id: s.id,
      count: Math.max(0, tally(after, s.res) - tally(before, s.res)),
      i,
    }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .map(({ id, count }) => ({ id, count }));
  const total = measure(after);
  return { items, original: total > 0 ? Math.min(1, measure(before) / total) : 0, size: total };
}
