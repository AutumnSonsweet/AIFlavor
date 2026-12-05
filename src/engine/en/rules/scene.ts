import { eligibleSentences } from '../../core/doc';
import type { Rule } from '../../core/types';
import { HEDGES, KNOWLEDGE_HEDGE, SCENES, TIME_WORDS } from '../data/styles';
import type { EnPlan } from '../plan';
import { lowerFirst } from '../text';
import { clamp, NO_LEAD, pickInOrder } from './util';

/** "In today's fast-paced world," in front of the first sentence, whatever it says. */
export const scene: Rule<EnPlan> = {
  id: 'scene',
  once: true,
  from: 'medium',
  limit() {
    return 1;
  },
  apply(doc, { rng, plan, bank }) {
    if (!plan.scene) return [];
    const first = eligibleSentences(doc)[0];
    if (first?.lead !== '' || NO_LEAD.test(first.body)) return [];
    const line = bank.take(rng, 'lead', SCENES, Number.POSITIVE_INFINITY);
    if (!line) return [];
    first.lead = line;
    first.body = lowerFirst(first.body);
    return [line];
  },
};

/** The careful style hedges a few sentences, and dates its knowledge. */
export const hedge: Rule<EnPlan> = {
  id: 'hedge',
  once: true,
  from: 'full',
  limit(_dose, n) {
    return clamp(n / 6, 1, 6);
  },
  apply(doc, { rng, plan, bank, limit }) {
    if (!plan.styles.includes('careful')) return [];
    // "Arguably, can we do Friday?" is not a sentence, so questions get no hedge.
    const open = eligibleSentences(doc).filter(
      (s) => s.lead === '' && !NO_LEAD.test(s.body) && !/\?/.test(s.end),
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
      s.body = lowerFirst(s.body);
      samples.push(line);
    }
    return samples;
  },
};
