import { eligibleSentences } from '../../core/doc';
import type { Rule } from '../../core/types';
import { LAUGH_RE, PARTICLE_GUARD, PARTICLES } from '../data/vocab';
import type { ZhPlan } from '../plan';
import { SWAP_RATE } from './swap';

/**
 * A3: drop the sentence-final particles and the laughter that make writing
 * sound like a person. Questions keep theirs.
 */
export function dropParticles(body: string, question: boolean): string {
  let out = body
    // Laughter at the start, with its comma.
    .replace(/^(?:[哈呵嘿嘻]){2,}[，,]?/u, '')
    // Laughter anywhere else.
    .replace(LAUGH_RE, '');
  if (!question) {
    const last = out.slice(-1);
    const prev = out.slice(-2, -1);
    if (last && PARTICLES.includes(last) && prev && !PARTICLE_GUARD.includes(prev))
      out = out.slice(0, -1);
  }
  // Before a comma, only the unmistakable ones.
  out = out.replace(/([^哎干毛啦嘻哈])[啊呀啦哦嘛](?=[，,])/gu, '$1');
  return out;
}

export const particles: Rule<ZhPlan> = {
  id: 'particles',
  from: 'light',
  limit(_dose, n) {
    return Math.max(1, n);
  },
  apply(doc, { rng, dose }) {
    const rate = SWAP_RATE[dose][1];
    const samples: string[] = [];
    for (const s of eligibleSentences(doc)) {
      const next = dropParticles(s.body, /^[？?]/.test(s.end));
      // Never empty a sentence out.
      if (next === s.body || !/\p{Script=Han}/u.test(next) || !rng.chance(rate)) continue;
      samples.push(`${s.body}→${next}`);
      s.body = next;
    }
    return samples;
  },
};
