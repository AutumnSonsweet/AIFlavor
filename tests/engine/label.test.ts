import { describe, expect, it } from 'vitest';
import { ingredients } from '../../src/engine/core/label';
import { engine as en } from '../../src/engine/en';
import { engine as zh } from '../../src/engine/zh';
import { SAMPLES as EN_SAMPLES } from '../../src/samples/en';
import { SAMPLES as ZH_SAMPLES } from '../../src/samples/zh';

describe('the ingredient list', () => {
  const specs = [
    { id: 'dash', res: [/——/g] },
    { id: 'bang', res: [/！/g] },
    { id: 'star', res: [/\*/g] },
  ];
  const chars = (s: string) => Array.from(s).length;

  it('counts only what the result has beyond the text it started from, the most first', () => {
    const r = ingredients(specs, chars, '我——你！', '我——你——他！！！——');
    expect(r.items).toEqual([
      { id: 'dash', count: 2 },
      { id: 'bang', count: 2 },
    ]);
  });

  it('says how much of the result is the writer’s own text', () => {
    expect(ingredients(specs, chars, 'abcd', 'abcdabcd').original).toBe(0.5);
    expect(ingredients(specs, chars, 'abcd', 'ab').original).toBe(1);
    expect(ingredients(specs, chars, '', '').original).toBe(0);
    expect(ingredients(specs, chars, 'ab', 'abcd').size).toBe(4);
  });

  it.each([
    ['zh', zh, ZH_SAMPLES],
    ['en', en, EN_SAMPLES],
  ] as const)(
    '%s: a full dose of every sample lists something, and nothing for the text alone',
    (_, e, samples) => {
      for (const s of samples) {
        const r = e.flavor(s.text, { dose: 'full', seed: 1 });
        const ing = e.ingredients(s.text, r.output);
        expect(ing.items.length, s.id).toBeGreaterThan(0);
        expect(ing.items.every((i) => i.count > 0)).toBe(true);
        expect(ing.original).toBeGreaterThan(0);
        expect(ing.original).toBeLessThan(1);
        expect(e.ingredients(s.text, s.text).items).toEqual([]);
      }
    },
  );

  it('does not count a dash the writer typed', () => {
    expect(zh.ingredients('我想——算了。', '我想——算了。').items).toEqual([]);
    expect(
      en.ingredients('I think — never mind.', 'I think — never mind. Furthermore, it matters.')
        .items,
    ).toEqual([{ id: 'connectors', count: 1 }]);
  });
});
