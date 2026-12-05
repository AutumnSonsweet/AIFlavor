import { eligibleSentences } from '../../core/doc';
import type { Dose, Rule, Sentence } from '../../core/types';
import { DEGREE, DEGREE_WORDS, EMOTION, SLANG, type SwapEntry, VOCAB } from '../data/vocab';
import type { ZhPlan } from '../plan';

/** Share of matches a dose swaps, by tier. About 40%, 70% and every one. */
export const SWAP_RATE: Readonly<Record<Dose, readonly [number, number]>> = {
  light: [0.55, 0.35],
  medium: [0.8, 0.65],
  full: [1, 1],
};

interface Candidate {
  sentence: Sentence;
  start: number;
  end: number;
  entry: SwapEntry;
}

const PUNCT_AFTER = /^[，,。！？!?；;：:、]/;

/** Non-overlapping matches in one sentence, leftmost first and longer first. */
export function findCandidates(
  sentence: Sentence,
  entries: readonly SwapEntry[],
  styles: readonly string[],
): Candidate[] {
  const body = sentence.body;
  const found: Candidate[] = [];
  for (const entry of entries) {
    if (entry.styles && !entry.styles.some((s) => styles.includes(s))) continue;
    let at = body.indexOf(entry.from);
    while (at !== -1) {
      const end = at + entry.from.length;
      const before = body.slice(Math.max(0, at - 2), at);
      const after = body.slice(end, end + 6);
      if (!entry.skip?.(before, after)) {
        let start = at;
        if (entry.absorb) {
          const degree = DEGREE_WORDS.find((w) => body.slice(0, at).endsWith(w));
          if (degree) start = at - degree.length;
        }
        found.push({ sentence, start, end, entry });
      }
      at = body.indexOf(entry.from, end);
    }
  }
  found.sort((x, y) => x.start - y.start || y.end - y.start - (x.end - x.start));
  const kept: Candidate[] = [];
  let reach = -1;
  for (const c of found) {
    if (c.start < reach) continue;
    kept.push(c);
    reach = c.end;
  }
  return kept;
}

/** Replacement text, minus a trailing comma when punctuation already follows. */
export function replacementFor(to: string, following: string): string {
  if (to.endsWith('，') && (following === '' || PUNCT_AFTER.test(following)))
    return to.slice(0, -1);
  return to;
}

/** A word swap over a table. Each match is swapped or not by chance, never twice. */
export function swapRule(id: string, entries: readonly SwapEntry[]): Rule<ZhPlan> {
  return {
    id,
    from: 'light',
    limit(_dose, n) {
      return Math.max(1, n) * 20;
    },
    apply(doc, { rng, dose, plan, limit }) {
      const [rate1, rate2] = SWAP_RATE[dose];
      const chosen: Candidate[] = [];
      for (const s of eligibleSentences(doc)) {
        for (const c of findCandidates(s, entries, plan.styles)) {
          if (rng.chance((c.entry.tier ?? 2) === 1 ? rate1 : rate2)) chosen.push(c);
        }
      }
      // Right to left inside each sentence, so offsets stay valid.
      const picked = chosen.slice(0, limit).sort((a, b) => b.start - a.start);
      const samples: string[] = [];
      for (const c of picked) {
        const s = c.sentence;
        const options = typeof c.entry.to === 'string' ? [c.entry.to] : c.entry.to;
        const rep = replacementFor(rng.pick(options), s.body.slice(c.end));
        const was = s.body.slice(c.start, c.end);
        s.body = s.body.slice(0, c.start) + rep + s.body.slice(c.end);
        samples.push(`${was}→${rep}`);
      }
      return samples;
    },
  };
}

export const slang = swapRule('slang', SLANG);
export const emotion = swapRule('emotion', EMOTION);
export const vocab = swapRule('vocab', VOCAB);
export const degree = swapRule('degree', DEGREE);
