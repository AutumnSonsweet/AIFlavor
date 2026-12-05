import { layoutRule } from '../../core/rules';
import type { EnPlan } from '../plan';
import { wordsOf } from '../text';

/** Longest lead-in a list item gets in bold, in words. */
const MOST_LEAD = 4;

/** The whole text as one list, or one sentence per paragraph. */
export const layout = layoutRule<EnPlan>({
  gap: ' ',
  leadIn(body) {
    const cut = body.indexOf(',');
    if (cut <= 0) return -1;
    const n = wordsOf(body.slice(0, cut)).length;
    return n >= 1 && n <= MOST_LEAD ? cut : -1;
  },
});
