import { seedFor } from '../engine/core/rng';
import { addSpoon, SPOON_LIMIT } from '../engine/core/spoon';
import type { Dose, Engine, FlavorResult, Spoonful } from '../engine/core/types';

/**
 * go: the main button. retry: start over from the text in another style.
 * spoon: season the current result once more. dose: the dose changed under a result.
 */
export type Action = 'go' | 'retry' | 'spoon' | 'dose';

/** What is on the result side of the page, and how it got there. */
export interface Session {
  text: string;
  dose: Dose;
  /** How many times the user asked to start over on this text. */
  attempt: number;
  spoons: Spoonful[];
  result: FlavorResult | null;
  /** No more spoonfuls: the limit, or nothing left that would read higher. */
  full: boolean;
}

export const NEW_SESSION: Session = {
  text: '',
  dose: 'medium',
  attempt: 0,
  spoons: [],
  result: null,
  full: false,
};

/**
 * The next state for an action on the text and dose now in the form. A spoonful
 * keeps the dish and adds to it; everything else starts again from the text,
 * which resets the spoonfuls. A new text starts again at the first attempt.
 * Throws whatever the engine throws.
 */
export function step(
  engine: Engine,
  s: Session,
  action: Action,
  text: string,
  dose: Dose,
): Session {
  const same = s.result !== null && text === s.text;
  if (action === 'spoon' && same && dose === s.dose && s.result) {
    if (s.full) return s;
    const next = addSpoon(engine.flavor, text, {
      dose,
      attempt: s.attempt,
      spoons: s.spoons,
      current: s.result,
    });
    if (!next) return { ...s, full: true };
    return { ...s, ...next, full: next.spoons.length >= SPOON_LIMIT };
  }
  const attempt = same ? s.attempt + (action === 'retry' ? 1 : 0) : 0;
  const result = engine.flavor(text, { dose, seed: seedFor(text, attempt) });
  return { text, dose, attempt, spoons: [], result, full: false };
}
