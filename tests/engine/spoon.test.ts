import { describe, expect, it } from 'vitest';
import { addEnds, room } from '../../src/engine/core/frame';
import { seedFor } from '../../src/engine/core/rng';
import { addSpoon, SPOON_LIMIT } from '../../src/engine/core/spoon';
import {
  DOSES,
  type Doc,
  type Dose,
  type FlavorOptions,
  type FlavorResult,
  type Spoonful,
} from '../../src/engine/core/types';
import * as en from '../../src/engine/en';
import * as zh from '../../src/engine/zh';
import { SAMPLES as EN_SAMPLES } from '../../src/samples/en';
import { SAMPLES as ZH_SAMPLES } from '../../src/samples/zh';

const ATTEMPTS = 4;

interface Lang {
  name: string;
  flavor: (text: string, opts: FlavorOptions) => FlavorResult;
  samples: ReadonlyArray<{ id: string; text: string }>;
  first: RegExp;
  /** Words (English) or Han characters (Chinese), for "how much of the text is still there". */
  tokens(text: string): string[];
}

const LANGS: Lang[] = [
  {
    name: 'zh',
    flavor: zh.flavor,
    samples: ZH_SAMPLES,
    first: /首先/g,
    tokens: (t) => t.match(/\p{Script=Han}/gu) ?? [],
  },
  {
    name: 'en',
    flavor: en.flavor,
    samples: EN_SAMPLES,
    first: /\bFirstly\b/g,
    tokens: (t) => t.toLowerCase().match(/[a-z']+/g) ?? [],
  },
];

const chains = new Map<string, FlavorResult[]>();

/** Every result from the first seasoning to the last spoonful that took. Worked out once. */
function chain(lang: Lang, text: string, dose: Dose, attempt: number): FlavorResult[] {
  const key = `${lang.name} ${dose} ${attempt} ${text}`;
  const known = chains.get(key);
  if (known) return known;
  let current = lang.flavor(text, { dose, seed: seedFor(text, attempt) });
  let spoons: Spoonful[] = [];
  const out = [current];
  for (let k = 0; k < SPOON_LIMIT; k++) {
    const next = addSpoon(lang.flavor, text, { dose, attempt, spoons, current });
    if (!next) break;
    current = next.result;
    spoons = next.spoons;
    out.push(current);
  }
  chains.set(key, out);
  return out;
}

/** Share of the earlier text's tokens that are still in the later one. */
function kept(lang: Lang, before: string, after: string): number {
  const left = new Map<string, number>();
  for (const t of lang.tokens(after.replace(/\*\*/g, ''))) left.set(t, (left.get(t) ?? 0) + 1);
  const was = lang.tokens(before.replace(/\*\*/g, ''));
  let hits = 0;
  for (const t of was) {
    const n = left.get(t) ?? 0;
    if (n > 0) {
      hits++;
      left.set(t, n - 1);
    }
  }
  return hits / Math.max(was.length, 1);
}

/** Sentences of six characters or more, markers and bullets stripped. */
function sentences(text: string): string[] {
  return text
    .replace(/\*\*/g, '')
    .split(/[。！？!?\n]|\.(?=\s|$)/u)
    .map((s) => s.replace(/^(?:[\s>#*\d.、\-•\p{Extended_Pictographic}]|️)+/u, '').trim())
    .filter((s) => s.length >= 6);
}

for (const lang of LANGS) {
  describe(`another spoonful (${lang.name})`, () => {
    it('reads higher with every spoonful, up to the limit, unless it is already at 99.5', () => {
      for (const s of lang.samples) {
        for (const dose of DOSES) {
          for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
            const results = chain(lang, s.text, dose, attempt);
            const where = `${s.id} ${dose} attempt ${attempt}`;
            const readings = results.map((r) => r.score);
            for (let k = 1; k < results.length; k++) {
              const [was, now] = [readings[k - 1] ?? 0, readings[k] ?? 0];
              if (was < 99.5) expect(now, `${where}: ${readings}`).toBeGreaterThan(was);
              else expect(now, `${where}: ${readings}`).toBeGreaterThanOrEqual(was);
            }
            // It only stops early near the top.
            if (results.length <= SPOON_LIMIT) {
              expect(readings.at(-1), `${where}: ${readings}`).toBeGreaterThanOrEqual(99.5);
            }
          }
        }
      }
    });

    it('keeps the dish: the text grows and almost every word of it stays', () => {
      for (const s of lang.samples) {
        for (const dose of DOSES) {
          const results = chain(lang, s.text, dose, 1);
          for (let k = 1; k < results.length; k++) {
            const [before, after] = [results[k - 1]?.output ?? '', results[k]?.output ?? ''];
            expect(after).not.toBe(before);
            expect(kept(lang, before, after), `${s.id} ${dose} spoon ${k}`).toBeGreaterThan(0.9);
          }
        }
      }
    });

    it('never repeats a line, and never says 首先 or Firstly twice', () => {
      for (const s of lang.samples) {
        const own = sentences(s.text);
        for (const dose of DOSES) {
          for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
            const last = chain(lang, s.text, dose, attempt).at(-1)?.output ?? '';
            const seen = sentences(last);
            const twice = seen.filter(
              (x, i) => seen.indexOf(x) !== i && own.indexOf(x) === own.lastIndexOf(x),
            );
            expect(twice, `${s.id} ${dose} attempt ${attempt}`).toEqual([]);
            expect(last.match(lang.first)?.length ?? 0).toBeLessThanOrEqual(1);
          }
        }
      }
    });

    it('keeps the closing lines within the caps, however many spoonfuls', () => {
      const most: Record<Dose, number> = { light: 2, medium: 4, full: 5 };
      for (const s of lang.samples) {
        for (const dose of DOSES) {
          for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
            const last = chain(lang, s.text, dose, attempt).at(-1);
            const ends = (last?.applied ?? [])
              .filter((h) => h.rule === 'ending')
              .flatMap((h) => h.samples)
              .filter((l) => !/Regenerate response|服务器繁忙/.test(l));
            expect(ends.length, `${s.id} ${dose}`).toBeLessThanOrEqual(most[dose]);
          }
        }
      }
    });

    it('stops at the limit', () => {
      const text = lang.samples[0]?.text ?? '';
      const results = chain(lang, text, 'medium', 0);
      const current = results.at(-1) as FlavorResult;
      const spoons = Array.from({ length: SPOON_LIMIT }, (_, i) => ({ seed: i }));
      expect(addSpoon(lang.flavor, text, { dose: 'medium', attempt: 0, spoons, current })).toBe(
        null,
      );
    });

    it('is deterministic, and no spoonful is the same as the first seasoning', () => {
      const text = lang.samples[1]?.text ?? '';
      const current = lang.flavor(text, { dose: 'medium', seed: seedFor(text, 2) });
      const state = { dose: 'medium' as const, attempt: 2, spoons: [], current };
      const a = addSpoon(lang.flavor, text, state);
      expect(a).toEqual(addSpoon(lang.flavor, text, state));
      expect(lang.flavor(text, { dose: 'medium', seed: 5, spoons: [] })).toEqual(
        lang.flavor(text, { dose: 'medium', seed: 5 }),
      );
    });
  });
}

describe('the frame around the text', () => {
  const doc = (): Doc => ({
    title: '',
    head: [],
    top: [],
    paragraphs: [],
    foot: [],
    opens: [],
    ends: [],
    tags: [],
  });

  it('counts the room left for opening and closing lines, the joke line aside', () => {
    const d = doc();
    expect(room(d, 'light')).toEqual({ open: 2, end: 2 });
    d.opens.push({ kind: 'think', text: '> …' }, { kind: 'praise', text: 'Great question!' });
    d.ends.push({ kind: 'egg', text: 'Regenerate response' });
    expect(room(d, 'full')).toEqual({ open: 2, end: 5 });
  });

  it('keeps closing lines in their usual order as spoonfuls add more', () => {
    const d = doc();
    const order = ['disclaimer', 'motto', 'closer', 'offer'];
    addEnds(
      d,
      [
        { kind: 'closer', text: 'c' },
        { kind: 'egg', text: 'e' },
      ],
      order,
    );
    addEnds(
      d,
      [
        { kind: 'offer', text: 'o' },
        { kind: 'disclaimer', text: 'd' },
      ],
      order,
    );
    expect(d.ends.map((l) => l.text)).toEqual(['d', 'c', 'o', 'e']);
  });
});
