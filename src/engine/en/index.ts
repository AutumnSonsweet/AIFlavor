import { createFlavor } from '../core/flavor';
import { ingredients } from '../core/label';
import type { Engine, Language } from '../core/types';
import { STYLE_IDS } from './data/styles';
import { type EnPlan, plan } from './plan';
import { RULES } from './rules';
import { score, TELLS } from './score';
import { countWords, hasLatin, PROTECT_SOURCE, splitSentences } from './segment';

export { MAX_CHARS, prepare } from '../core/doc';
export { fnv1a, seedFor } from '../core/rng';
export type { Dose, FlavorOptions, FlavorResult, RuleHit } from '../core/types';
export { DOSES, isDose } from '../core/types';
export { STYLE_IDS } from './data/styles';
export { MAX_SCORE, score } from './score';
export { hasLatin } from './segment';

export const EN: Language<EnPlan> = {
  protect: PROTECT_SOURCE,
  split: splitSentences,
  styles: STYLE_IDS,
  plan,
  rules: RULES,
  score,
};

/**
 * Turn English writing into something that reads like a chatbot wrote it.
 * Pure and deterministic: same text, dose and seed give the same result.
 */
export const flavor = createFlavor(EN);

export const engine: Engine = {
  flavor,
  score,
  detect: hasLatin,
  ingredients: (before, after) => ingredients(TELLS, countWords, before, after),
};
