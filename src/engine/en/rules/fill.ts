import type { Dose } from '../../core/types';
import { CHAIN } from '../data/styles';
import type { EnPlan } from '../plan';
import { fixArticle } from '../text';

const CHAIN_LENGTH: Readonly<Record<Dose, number>> = { light: 3, medium: 5, full: CHAIN.length };

/** "a, b, and c" with an Oxford comma. */
export function listOf(items: readonly string[]): string {
  if (items.length <= 2) return items.join(' and ');
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/** Put `value` in place of every `{key}`, making a lone "a" or "an" just before it agree ("an apology"). */
function put(line: string, key: string, value: string): string {
  const [head = '', ...rest] = line.split(`{${key}}`);
  return rest.reduce((out, part) => (value ? fixArticle(out, value) : out) + value + part, head);
}

/** Fill {noun}, {intent}, {feel}, {chain} and {last} in a canned line. */
export function fill(line: string, plan: EnPlan, dose: Dose, last = ''): string {
  let out = put(line, 'noun', plan.topic.noun);
  out = put(out, 'intent', plan.topic.intent);
  out = put(out, 'feel', plan.topic.feel);
  out = put(out, 'chain', listOf(CHAIN.slice(0, CHAIN_LENGTH[dose])));
  return put(out, 'last', last);
}
