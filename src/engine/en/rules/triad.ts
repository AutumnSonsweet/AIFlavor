import { insertedSentence } from '../../core/doc';
import { insertAfter } from '../../core/rules';
import type { Rule } from '../../core/types';
import { TRIAD_TEMPLATES, TRIADS } from '../data/styles';
import type { EnPlan } from '../plan';
import { close } from './util';

export function triadSentence(template: string, words: readonly string[]): string {
  return template.replace(/\{(\d)\}/g, (_m, i: string) => words[Number(i)] ?? '');
}

/** "It's about clarity, connection, and, ultimately, growth." dropped in past the first third. */
export const triad: Rule<EnPlan> = {
  id: 'triad',
  once: true,
  from: 'full',
  limit(_dose, n) {
    return n >= 8 ? 2 : 1;
  },
  apply(doc, { rng, limit, plan, bank }) {
    if (!plan.triad) return [];
    const words = rng.shuffle(TRIADS);
    const samples: string[] = [];
    for (let i = 0; i < limit; i++) {
      const template = bank.take(rng, 'triad', TRIAD_TEMPLATES, Number.POSITIVE_INFINITY);
      const set = words[i];
      if (!template || !set) break;
      const text = triadSentence(template, set);
      if (!insertAfter(doc, rng, () => insertedSentence(text, '. '), close)) break;
      samples.push(text);
    }
    return samples;
  },
};
