import { eligibleSentences } from '../../core/doc';
import type { Rule } from '../../core/types';
import { HEDGES, KNOWLEDGE_HEDGE, SCENES, TIME_WORDS } from '../data/styles';
import type { ZhPlan } from '../plan';
import { clamp, OPENING_CONNECTIVE, pickInOrder } from './util';

/** "在当今这个快节奏的时代，" in front of the first sentence, whatever it says. */
export const scene: Rule<ZhPlan> = {
  id: 'scene',
  once: true,
  from: 'medium',
  limit() {
    return 1;
  },
  apply(doc, { rng, plan, bank }) {
    if (!plan.scene) return [];
    const first = eligibleSentences(doc)[0];
    if (first?.lead !== '' || OPENING_CONNECTIVE.test(first.body)) return [];
    const line = bank.take(rng, 'lead', SCENES, Number.POSITIVE_INFINITY);
    if (!line) return [];
    first.lead = line;
    return [line];
  },
};

/** A6: the careful style hedges a few sentences, and dates its knowledge. */
export const hedge: Rule<ZhPlan> = {
  id: 'hedge',
  once: true,
  from: 'full',
  limit(_dose, n) {
    return clamp(n / 6, 1, 6);
  },
  apply(doc, { rng, plan, bank, limit }) {
    if (!plan.styles.includes('careful')) return [];
    const open = eligibleSentences(doc).filter(
      (s) => s.lead === '' && !OPENING_CONNECTIVE.test(s.body),
    );
    const samples: string[] = [];
    for (const s of pickInOrder(open, limit, rng.shuffle)) {
      const timely = TIME_WORDS.test(s.body) && !bank.has(KNOWLEDGE_HEDGE);
      const line = timely
        ? KNOWLEDGE_HEDGE
        : bank.take(rng, 'lead', HEDGES, Number.POSITIVE_INFINITY);
      if (!line) break;
      if (timely) bank.use('lead', line);
      s.lead = line;
      samples.push(line);
    }
    return samples;
  },
};
