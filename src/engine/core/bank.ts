import type { Rng } from './rng';
import type { Bank, Dose } from './types';

/** How many lines one category may put into a single output, unless the caller says. */
export function defaultCap(dose: Dose): number {
  return dose === 'full' ? 3 : 2;
}

/**
 * A fresh bank for one output. Lines are compared after trimming, so the same
 * sentence with or without a trailing space still counts as a repeat.
 */
export function createBank(dose: Dose): Bank {
  const used = new Set<string>();
  const counts = new Map<string, number>();
  const key = (line: string) => line.trim();
  const bump = (category: string) => counts.set(category, (counts.get(category) ?? 0) + 1);
  return {
    take(rng: Rng, category: string, pool: readonly string[], cap = defaultCap(dose)) {
      if ((counts.get(category) ?? 0) >= cap) return null;
      const fresh = pool.filter((line) => line !== '' && !used.has(key(line)));
      if (fresh.length === 0) return null;
      const line = rng.pick(fresh);
      used.add(key(line));
      bump(category);
      return line;
    },
    use(category: string, line: string) {
      used.add(key(line));
      bump(category);
    },
    has(line: string) {
      return used.has(key(line));
    },
    count(category: string) {
      return counts.get(category) ?? 0;
    },
    total(kind: string) {
      let n = 0;
      for (const [category, c] of counts) if (category.startsWith(`${kind}:`)) n += c;
      return n;
    },
  };
}
