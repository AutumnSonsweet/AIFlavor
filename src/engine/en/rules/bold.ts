import { eligibleSentences } from '../../core/doc';
import type { Rule, Sentence } from '../../core/types';
import { clamp, pickInOrder } from '../../core/util';
import { BOLD_TERMS } from '../data/words';
import type { EnPlan } from '../plan';
import { findAll, type Hit, phraseRegex } from '../text';

const TERMS_RE = phraseRegex(BOLD_TERMS);

/**
 * **Bold** on a few of the words a chatbot is proudest of: in a whole packet that
 * shows off, and two more with every later spoonful.
 */
export const bold: Rule<EnPlan> = {
  id: 'bold',
  from: 'medium',
  limit(_dose, n) {
    return clamp(n / 3, 2, 6);
  },
  apply(doc, { rng, limit, plan, dose, spoon }) {
    const showy = plan.structure || plan.styles.some((st) => st === 'report' || st === 'sycophant');
    if (!spoon && (dose !== 'full' || !showy)) return [];
    const sites: Array<{ sentence: Sentence; hit: Hit }> = [];
    for (const sentence of eligibleSentences(doc)) {
      if (sentence.body.includes('**')) continue;
      // One per sentence is plenty.
      const hit = findAll(sentence.body, TERMS_RE)[0];
      if (hit) sites.push({ sentence, hit });
    }
    return pickInOrder(sites, spoon ? Math.min(2, limit) : limit, rng.shuffle).map(
      ({ sentence, hit }) => {
        const b = sentence.body;
        sentence.body = `${b.slice(0, hit.start)}**${hit.text}**${b.slice(hit.end)}`;
        return hit.text;
      },
    );
  },
};
