import { fnv1a, seedFor } from './rng';
import type { Dose, FlavorOptions, FlavorResult, Spoonful } from './types';

/**
 * Extra spoonfuls one result takes. Three is where the room runs out: a pinch
 * has used its four canned lines, the opening and closing lines are full, and
 * a whole packet reads 99-something, where more seasoning only adds length.
 */
export const SPOON_LIMIT = 3;

/**
 * Candidates for one spoonful: four, and six more only when none of the first
 * four reads higher. Every fourth one stirs instead of pouring, since once the
 * canned lines are in, more of them only dilute and emphasis still reads stronger.
 */
const TRIES = 4;
const MORE = 6;

/** A reading this high may stay where it is; there is only 0.4 left to go. */
const NEAR_TOP = 99.5;

/** Seed of one candidate for one spoonful of one attempt. */
export function spoonSeed(text: string, attempt: number, spoon: number, candidate: number): number {
  return fnv1a(`${seedFor(text, attempt)}:${spoon}:${candidate}`);
}

export interface SpoonState {
  dose: Dose;
  attempt: number;
  /** The spoonfuls already in `current`. */
  spoons: readonly Spoonful[];
  current: FlavorResult;
}

/**
 * One more spoonful on top of the current result: the same dish with more
 * seasoning, reading higher than before, or no lower once it is near the top.
 * The candidate that reads highest wins. Null when there is no room left or
 * nothing would do.
 */
export function addSpoon(
  flavor: (text: string, opts: FlavorOptions) => FlavorResult,
  text: string,
  { dose, attempt, spoons, current }: SpoonState,
): { result: FlavorResult; spoons: Spoonful[] } | null {
  if (spoons.length >= SPOON_LIMIT) return null;
  const was = current.score;
  const good = (score: number) => score > was || (score === was && was >= NEAR_TOP);
  let best: { result: FlavorResult; spoons: Spoonful[] } | null = null;
  for (let c = 0; c < TRIES + MORE; c++) {
    if (c === TRIES && best && good(best.result.score)) break;
    const seed = spoonSeed(text, attempt, spoons.length + 1, c);
    const next = [...spoons, { seed, stir: c % TRIES === TRIES - 1 }];
    const result = flavor(text, { dose, seed: seedFor(text, attempt), spoons: next });
    if (result.output === current.output) continue;
    if (!best || result.score > best.result.score) best = { result, spoons: next };
  }
  return best && good(best.result.score) ? best : null;
}
