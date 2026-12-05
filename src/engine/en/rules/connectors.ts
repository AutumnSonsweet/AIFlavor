import { connectorsRule } from '../../core/rules';
import { FAMILIES } from '../data/styles';
import type { EnPlan } from '../plan';
import { lowerFirst } from '../text';
import { NO_LEAD } from './util';

/** Sentence openers from the plan's families: Firstly, On one hand, Here's the thing ... */
export const connectors = connectorsRule<EnPlan>({
  families: FAMILIES,
  skip: NO_LEAD,
  fallback: 'addOn',
  attach(s) {
    // "Here's the thing: Sam called." keeps its capital after a colon.
    if (!s.lead.trimEnd().endsWith(':')) s.body = lowerFirst(s.body);
  },
});
