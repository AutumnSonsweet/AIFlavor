import { headingsRule } from '../../core/rules';
import { HEADINGS } from '../data/styles';
import type { EnPlan } from '../plan';

/** "**1. Overview**" and friends over sections of the text. */
export const headings = headingsRule<EnPlan>(HEADINGS);
