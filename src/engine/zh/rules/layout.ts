import { layoutRule } from '../../core/rules';
import type { ZhPlan } from '../plan';

/** Longest lead-in a list item gets in bold, in characters. */
const MOST_LEAD = 8;

/** The whole text as one list, or one sentence per paragraph. */
export const layout = layoutRule<ZhPlan>({
  gap: '',
  leadIn(body) {
    const cut = body.search(/[，,]/u);
    return cut >= 2 && cut <= MOST_LEAD ? cut : -1;
  },
});
