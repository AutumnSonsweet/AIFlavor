import { eligibleSentences } from '../../core/doc';
import type { Rule } from '../../core/types';
import type { EnPlan } from '../plan';
import { wordsOf } from '../text';
import { SWAP_RATE } from './vocab';

const LAUGH = /(^|\s)(?:lol|lmao|haha(?:ha)*|hehe)(?=$|[\s,.!?])/gi;

/** Calm a sentence down: one "!" or "?" at a time, and no "lol". */
export function calm(body: string, end: string): { body: string; end: string } {
  let b = body;
  const stripped = b
    .replace(LAUGH, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1');
  if (wordsOf(stripped).length >= 2) b = stripped.trimEnd();
  const e = end.replace(/^([!?])[!?]+/, '$1');
  return { body: b, end: e };
}

/** D2: chatbots do not shout or laugh at their own jokes. */
export const tidy: Rule<EnPlan> = {
  id: 'tidy',
  from: 'light',
  limit(_dose, n) {
    return Math.max(1, n);
  },
  apply(doc, { rng, dose }) {
    const rate = SWAP_RATE[dose][1];
    const samples: string[] = [];
    for (const s of eligibleSentences(doc)) {
      const next = calm(s.body, s.end);
      if (next.body === s.body && next.end === s.end) continue;
      if (!rng.chance(rate)) continue;
      samples.push(`${s.body}${s.end}→${next.body}${next.end}`);
      s.body = next.body;
      s.end = next.end;
    }
    return samples;
  },
};
