import { describe, expect, it } from 'vitest';
import { seedFor } from '../../src/engine/core/rng';
import { SPOON_LIMIT } from '../../src/engine/core/spoon';
import type { Engine, FlavorResult } from '../../src/engine/core/types';
import { engine as en } from '../../src/engine/en';
import { engine as zh } from '../../src/engine/zh';
import { SAMPLES as EN_SAMPLES } from '../../src/samples/en';
import { SAMPLES as ZH_SAMPLES } from '../../src/samples/zh';
import { NEW_SESSION, type Session, step } from '../../src/ui/session';

const result = (s: Session) => s.result as FlavorResult;

for (const [name, engine, samples] of [
  ['zh', zh, ZH_SAMPLES],
  ['en', en, EN_SAMPLES],
] as const) {
  const text = samples[0]?.text ?? '';
  const other = samples[1]?.text ?? '';

  describe(`spoonfuls and retries (${name})`, () => {
    it('adds up to the limit, reading higher each time until near the top, then stops', () => {
      let s = step(engine, NEW_SESSION, 'go', text, 'medium');
      expect(s).toMatchObject({ attempt: 0, spoons: [], full: false });
      for (let k = 1; k <= SPOON_LIMIT; k++) {
        const next = step(engine, s, 'spoon', text, 'medium');
        expect(next.spoons).toHaveLength(k);
        expect(next.attempt).toBe(0);
        // From 99.5 up a spoonful may only hold the reading: there is 0.4 left to go.
        const was = result(s).score;
        if (was < 99.5) expect(result(next).score).toBeGreaterThan(was);
        else expect(result(next).score).toBeGreaterThanOrEqual(was);
        expect(next.full).toBe(k === SPOON_LIMIT);
        s = next;
      }
      // Another press changes nothing.
      expect(step(engine, s, 'spoon', text, 'medium')).toBe(s);
    });

    it('starts over in another style on retry, at the same dose, with no spoonfuls', () => {
      let s = step(engine, NEW_SESSION, 'go', text, 'full');
      s = step(engine, s, 'spoon', text, 'full');
      s = step(engine, s, 'spoon', text, 'full');
      const retried = step(engine, s, 'retry', text, 'full');
      expect(retried).toMatchObject({ attempt: 1, spoons: [], full: false, dose: 'full' });
      expect(result(retried)).toEqual(
        engine.flavor(text, { dose: 'full', seed: seedFor(text, 1) }),
      );
      expect(result(retried).output).not.toBe(result(s).output);
    });

    it('a new dose or a new text starts the spoonfuls again', () => {
      let s = step(engine, NEW_SESSION, 'go', text, 'medium');
      s = step(engine, s, 'retry', text, 'medium');
      s = step(engine, s, 'spoon', text, 'medium');
      const dosed = step(engine, s, 'dose', text, 'light');
      expect(dosed).toMatchObject({ attempt: 1, spoons: [], full: false, dose: 'light' });
      // A spoonful asked for on a different text seasons that text from the start.
      const moved = step(engine, s, 'spoon', other, 'medium');
      expect(moved).toMatchObject({ text: other, attempt: 0, spoons: [], full: false });
      // So does a spoonful asked for at a different dose.
      expect(step(engine, s, 'spoon', text, 'full')).toMatchObject({ spoons: [], dose: 'full' });
      // The main button keeps the attempt but drops the spoonfuls.
      expect(step(engine, s, 'go', text, 'medium')).toMatchObject({ attempt: 1, spoons: [] });
    });
  });
}

describe('a spoonful that cannot read higher', () => {
  it('ends the spoonfuls early and leaves the result as it was', () => {
    // An engine whose every output reads the same: nothing can go higher.
    const flat: Engine = {
      flavor: (text, opts) => ({
        output: `${text} ${opts.spoons?.length ?? 0}`,
        score: 50,
        applied: [],
        truncated: false,
        styles: [],
        shape: '',
      }),
      score: () => 50,
      detect: () => true,
      ingredients: () => ({ items: [], original: 1, size: 0 }),
    };
    const s = step(flat, NEW_SESSION, 'go', 'hi', 'medium');
    const next = step(flat, s, 'spoon', 'hi', 'medium');
    expect(next.full).toBe(true);
    expect(next.result).toBe(s.result);
    expect(next.spoons).toEqual([]);
  });
});
