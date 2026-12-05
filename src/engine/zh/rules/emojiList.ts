import { emojiListRule } from '../../core/rules';
import { LIST_EMOJI } from '../data/styles';
import type { ZhPlan } from '../plan';

/** A paragraph turned into a list with emoji for bullets. */
export const emojiList = emojiListRule<ZhPlan>(LIST_EMOJI);
