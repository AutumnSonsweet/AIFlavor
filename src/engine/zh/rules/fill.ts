import type { Dose } from '../../core/types';
import { CHAIN } from '../data/styles';
import type { ZhPlan } from '../plan';

const CHAIN_LENGTH: Readonly<Record<Dose, number>> = { light: 3, medium: 5, full: CHAIN.length };

/** Fill {unit}, {noun}, {intent}, {feel}, {chain} and {last} in a canned line. */
export function fill(line: string, plan: ZhPlan, dose: Dose, last = ''): string {
  return line
    .replace(/\{unit\}/g, plan.topic.unit)
    .replace(/\{noun\}/g, plan.topic.noun)
    .replace(/\{intent\}/g, plan.topic.intent)
    .replace(/\{feel\}/g, plan.topic.feel)
    .replace(/\{chain\}/g, CHAIN.slice(0, CHAIN_LENGTH[dose]).join('、'))
    .replace(/\{last\}/g, last);
}
