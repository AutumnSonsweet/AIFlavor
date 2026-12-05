import { eligibleSentences } from '../../core/doc';
import type { Rule } from '../../core/types';
import { COLLAPSE_TO_ONE } from '../data/vocab';
import type { ZhPlan } from '../plan';
import { SWAP_RATE } from './swap';

const HAN = /\p{Script=Han}/u;
const ALNUM = /[A-Za-z0-9]/;
const REPEAT_RE = /(\p{Script=Han})\1{2,}/gu;

/** D1: a space between Chinese and Latin letters or digits, as style guides ask. */
export function spaceOut(body: string, protectedText: (ch: string) => string): string {
  const chars = Array.from(body);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const a = chars[i] ?? '';
    const b = chars[i + 1] ?? '';
    out += a;
    if (!b) continue;
    const aEnd = ALNUM.test(a) || /[A-Za-z0-9%]$/.test(protectedText(a));
    const bStart = ALNUM.test(b) || /^[A-Za-z0-9]/.test(protectedText(b));
    if ((HAN.test(a) && bStart) || (aEnd && HAN.test(b))) out += ' ';
  }
  return out;
}

/** D2: one exclamation or question mark is enough, and no tildes. */
export function calmEnd(end: string): string {
  return end.replace(/^[！!？?。.～~]+/, (run) => {
    if (/[？?]/.test(run)) return '？';
    if (/[！!]/.test(run)) return '！';
    if (/[。.]/.test(run)) return '。';
    return '。';
  });
}

/** D5: 哈哈哈哈 → 哈哈, 好好好 → 好. */
export function collapseRepeats(body: string): string {
  return body.replace(REPEAT_RE, (_run, ch: string) =>
    COLLAPSE_TO_ONE.includes(ch) ? ch : ch + ch,
  );
}

/** Tidy typography: spacing, punctuation runs, repeated characters. */
export const tidy: Rule<ZhPlan> = {
  id: 'tidy',
  from: 'light',
  limit(_dose, n) {
    return Math.max(1, n) * 3;
  },
  apply(doc, { rng, dose, protectedText }) {
    const rate = SWAP_RATE[dose][1];
    const samples: string[] = [];
    for (const s of eligibleSentences(doc)) {
      if (!rng.chance(rate)) continue;
      const before = s.body;
      s.body = collapseRepeats(spaceOut(s.body.replace(/[～~]+/g, ''), protectedText));
      const end = calmEnd(s.end);
      if (s.body !== before) samples.push(`${before}→${s.body}`);
      if (end !== s.end) {
        samples.push(`${s.end.trim()}→${end.trim()}`);
        s.end = end;
      }
    }
    return samples;
  },
};
