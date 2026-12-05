import { emojiListRule } from '../../core/rules';
import { LIST_EMOJI } from '../data/styles';
import type { EnPlan } from '../plan';

/** A paragraph turned into a list with emoji for bullets. */
export const emojiList = emojiListRule<EnPlan>(LIST_EMOJI);
