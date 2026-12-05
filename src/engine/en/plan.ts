import { ruleRng } from '../core/rng';
import { makePlan, type Shape, type ShapePlan } from '../core/shape';
import type { PlanInput } from '../core/types';
import { SALUTATION, SHAPE, STYLES, type Topic, topicOf } from './data/styles';
import { wordsOf } from './text';

export interface EnPlan extends ShapePlan {
  topic: Topic;
  /** The text opens like an email: "Hi Dana," on a line of its own. */
  email: boolean;
  /** The text asks something, so "Great question!" is fair game. */
  asks: boolean;
  /** "I hope this email finds you well" goes under the salutation. */
  greet: boolean;
}

/** "Hi Dana," or "Dear team," alone on the first line. */
export function isEmail(text: string): boolean {
  const first = text.trim().split('\n')[0]?.trim() ?? '';
  return SALUTATION.test(first) && wordsOf(first).length <= 5 && !/[.!?]$/.test(first);
}

/** Styles and shape for one output, plus what the text seems to be about. */
export function plan(input: PlanInput): EnPlan {
  const email = isEmail(input.text);
  // A hook above "Hi Dana," reads like a mistake, not a post.
  const unfit = (s: Shape) => email && s === 'social';
  const shape = makePlan(input, STYLES, { ...SHAPE, unfit });
  // In a pinch the one canned line is either the email greeting or the usual opening.
  // The greeting comes with the first seasoning or not at all.
  const greet =
    email &&
    !input.spoon &&
    (input.dose !== 'light' || (shape.open.length > 0 && ruleRng(input.seed, 'greet').chance(0.5)));
  return {
    ...shape,
    topic: topicOf(input.text, email),
    email,
    asks: /\?/.test(input.text),
    greet,
  };
}
