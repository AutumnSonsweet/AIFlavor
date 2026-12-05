import { headingsRule } from '../../core/rules';
import { HEADINGS } from '../data/styles';
import type { ZhPlan } from '../plan';

/** "**1. 核心观点**" and friends over sections of the text. */
export const headings = headingsRule<ZhPlan>(HEADINGS);
