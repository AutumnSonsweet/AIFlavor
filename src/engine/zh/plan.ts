import { makePlan, type ShapePlan } from '../core/shape';
import type { PlanInput } from '../core/types';
import { SHAPE, STYLES, type Topic, topicOf } from './data/styles';

export interface ZhPlan extends ShapePlan {
  topic: Topic;
}

/** Styles and shape for one output, plus what the text seems to be about. */
export function plan(input: PlanInput): ZhPlan {
  return { ...makePlan(input, STYLES, SHAPE), topic: topicOf(input.text) };
}
