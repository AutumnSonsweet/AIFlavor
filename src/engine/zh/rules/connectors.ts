import { connectorsRule } from '../../core/rules';
import { FAMILIES } from '../data/styles';
import type { ZhPlan } from '../plan';
import { OPENING_CONNECTIVE } from './util';

/** Sentence openers from the plan's families: 首先/其次, 第一/第二, 说白了, 从…来看 ... */
export const connectors = connectorsRule<ZhPlan>({
  families: FAMILIES,
  skip: OPENING_CONNECTIVE,
  fallback: 'addOn',
});
