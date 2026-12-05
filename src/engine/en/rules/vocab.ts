import { eligibleSentences } from '../../core/doc';
import type { Dose, Rule, Sentence } from '../../core/types';
import { VOCAB, type VocabEntry } from '../data/vocab';
import type { EnPlan } from '../plan';
import { dropComma, findAll, fixArticle, matchCase, phraseRegex } from '../text';

/** Share of matches a dose swaps, by tier. About 40%, 70% and every one. */
export const SWAP_RATE: Readonly<Record<Dose, readonly [number, number]>> = {
  light: [0.55, 0.35],
  medium: [0.8, 0.65],
  full: [1, 1],
};

const PATTERNS: ReadonlyArray<{ entry: VocabEntry; re: RegExp }> = VOCAB.map((entry) => ({
  entry,
  re: phraseRegex(entry.from),
}));

interface Candidate {
  sentence: Sentence;
  start: number;
  end: number;
  text: string;
  entry: VocabEntry;
}

/** Non-overlapping matches in one sentence, leftmost first and longer first. */
export function findCandidates(sentence: Sentence, styles: readonly string[] = []): Candidate[] {
  const body = sentence.body;
  const found: Candidate[] = [];
  for (const { entry, re } of PATTERNS) {
    if (entry.styles && !entry.styles.some((s) => styles.includes(s))) continue;
    for (const hit of findAll(body, re)) {
      if (entry.start && hit.start !== 0) continue;
      const before = body.slice(Math.max(0, hit.start - 30), hit.start);
      const after = body.slice(hit.end, hit.end + 30);
      if (entry.skipBefore?.test(before) || entry.skipAfter?.test(after)) continue;
      found.push({ sentence, ...hit, entry });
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

/** The replacement for one hit: capitals copied, stray comma dropped. */
export function replacementFor(to: string, original: string, following: string): string {
  return dropComma(matchCase(original, to), following);
}

/** Plain words to the ones chatbots reach for. Each match is swapped or not by chance. */
export const vocab: Rule<EnPlan> = {
  id: 'vocab',
  from: 'light',
  limit(_dose, n) {
    return Math.max(1, n) * 20;
  },
  apply(doc, { rng, dose, plan, limit }) {
    const [rate1, rate2] = SWAP_RATE[dose];
    const chosen: Candidate[] = [];
    for (const s of eligibleSentences(doc)) {
      for (const c of findCandidates(s, plan.styles)) {
        if (rng.chance(c.entry.tier === 1 ? rate1 : rate2)) chosen.push(c);
      }
    }
    // Right to left inside each sentence so offsets stay valid. An article fix only
    // touches the word right before a hit, which no other hit overlaps.
    const picked = chosen.slice(0, limit).sort((a, b) => b.start - a.start);
    const samples: string[] = [];
    for (const c of picked) {
      const s = c.sentence;
      const options = typeof c.entry.to === 'string' ? [c.entry.to] : c.entry.to;
      const rep = replacementFor(rng.pick(options), c.text, s.body.slice(c.end));
      const prefix = fixArticle(s.body.slice(0, c.start), rep);
      s.body = prefix + rep + s.body.slice(c.end);
      samples.push(`${c.text}→${rep}`);
    }
    return samples;
  },
};
