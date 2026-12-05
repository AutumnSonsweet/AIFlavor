import { describe, expect, it } from 'vitest';
import { SHAPES, shapeAt } from '../../src/engine/core/shape';
import type { FlavorOptions, FlavorResult } from '../../src/engine/core/types';
import * as en from '../../src/engine/en';
import * as zh from '../../src/engine/zh';
import { SAMPLES as EN_SAMPLES } from '../../src/samples/en';
import { SAMPLES as ZH_SAMPLES } from '../../src/samples/zh';

interface Lang {
  name: string;
  flavor: (text: string, opts: FlavorOptions) => FlavorResult;
  seedFor: (text: string, attempt: number) => number;
  samples: ReadonlyArray<{ id: string; text: string }>;
}

const LANGS: Lang[] = [
  { name: 'zh', flavor: zh.flavor, seedFor: zh.seedFor, samples: ZH_SAMPLES },
  { name: 'en', flavor: en.flavor, seedFor: en.seedFor, samples: EN_SAMPLES },
];

const blocks = (output: string) => output.split('\n\n');

describe('shapes', () => {
  it('walk through every shape in each run of seeds, never the same one twice in a row', () => {
    const n = SHAPES.length;
    for (const start of [0, 10, 1230, 4_294_967_200]) {
      for (let seed = start; seed < start + 5 * n; seed++) {
        expect(shapeAt(seed + 1), `seed ${seed}`).not.toBe(shapeAt(seed));
      }
    }
    for (let block = 0; block < 50; block++) {
      const run = Array.from({ length: n }, (_, i) => shapeAt(block * n + i));
      expect(new Set(run).size).toBe(n);
    }
  });

  for (const lang of LANGS) {
    describe(lang.name, () => {
      it('gives another shape on every retry, and many in ten', () => {
        for (const s of lang.samples) {
          for (const dose of ['medium', 'full'] as const) {
            const shapes = Array.from(
              { length: 20 },
              (_, i) => lang.flavor(s.text, { dose, seed: lang.seedFor(s.text, i) }).shape,
            );
            for (let i = 1; i < shapes.length; i++) {
              expect(shapes[i], `${s.id} ${dose}: ${shapes}`).not.toBe(shapes[i - 1]);
            }
            expect(new Set(shapes.slice(0, 10)).size, s.id).toBeGreaterThanOrEqual(7);
          }
        }
      });

      it('keeps a pinch classic: one canned line, no set pieces', () => {
        for (const s of lang.samples) {
          for (let i = 0; i < 10; i++) {
            const r = lang.flavor(s.text, { dose: 'light', seed: lang.seedFor(s.text, i) });
            expect(r.shape).toBe('classic');
            expect(r.applied.map((h) => h.rule)).not.toContain('pieces');
          }
        }
      });

      it('takes a shape it is asked for, and steps aside when the text is too short for it', () => {
        const text = lang.samples[1]?.text ?? '';
        for (const shape of SHAPES) {
          expect(lang.flavor(text, { dose: 'medium', seed: 3, shape }).shape).toBe(shape);
        }
        const short =
          lang.name === 'zh'
            ? '今天下雨了，我没带伞。'
            : 'It rained today and I forgot my umbrella.';
        expect(lang.flavor(short, { dose: 'medium', seed: 3, shape: 'list' }).shape).not.toBe(
          'list',
        );
        expect(lang.flavor(text, { dose: 'medium', seed: 3, shape: 'nope' }).shape).toMatch(/\w/);
      });

      it('lays a list out as one list, with the salutation and the signature left alone', () => {
        for (const s of lang.samples) {
          for (let seed = 0; seed < 6; seed++) {
            const r = lang.flavor(s.text, { dose: 'medium', seed, shape: 'list' });
            const list = blocks(r.output).filter((b) =>
              /^(?:\d+\.|-|\p{Extended_Pictographic}) /u.test(b),
            );
            expect(list, r.output).toHaveLength(1);
            expect(list[0]?.split('\n').length, r.output).toBeGreaterThanOrEqual(3);
            expect(r.output).not.toMatch(
              /^(?:\d+\.|-|\p{Extended_Pictographic}) (?:Hi Dana|Thanks|Sam)\b/mu,
            );
          }
        }
      });

      it('writes a post with its hook on top and the hashtags last', () => {
        const text = lang.samples[3]?.text ?? '';
        for (let seed = 0; seed < 6; seed++) {
          const r = lang.flavor(text, { dose: 'medium', seed, shape: 'social' });
          const parts = blocks(r.output);
          expect(parts.at(-1), r.output).toMatch(/^#\S+(?: #\S+){2,}$/u);
          expect(r.applied.find((h) => h.rule === 'pieces')?.samples[0]).toBe(parts[0]);
          // One sentence a line.
          expect(parts.length, r.output).toBeGreaterThanOrEqual(6);
        }
      });

      it('gives two versions, the short one in words of its own line', () => {
        for (const s of lang.samples) {
          const r = lang.flavor(s.text, { dose: 'medium', seed: 2, shape: 'versions' });
          const marks = r.output.match(
            lang.name === 'zh' ? /\*\*版本[一二]：/g : /\*\*Version [12]: /g,
          );
          expect(marks, r.output).toHaveLength(2);
          const short = blocks(r.output).find((b) => /版本二|Version 2/.test(b)) ?? '';
          const line = short.split('\n')[1] ?? '';
          expect(line.length, short).toBeGreaterThan(10);
          expect(r.output.split(line).length - 1, short).toBe(1);
        }
      });

      it('puts the table under the text, and the conclusion first when asked', () => {
        const text = lang.samples[0]?.text ?? '';
        const table = lang.flavor(text, { dose: 'medium', seed: 1, shape: 'table' }).output;
        expect(table).toMatch(
          /^### .+\n\| .+ \| .+ \|\n\| --- \| --- \|\n(?:\| .+ \| .+ \|\n?){4}/m,
        );
        for (let seed = 0; seed < 6; seed++) {
          const r = lang.flavor(text, { dose: 'medium', seed, shape: 'tldr' });
          const hit = r.applied.find((h) => h.rule === 'summary');
          const at = blocks(r.output).indexOf(hit?.samples[0] ?? '-');
          expect(at, r.output).toBeGreaterThanOrEqual(0);
          expect(at, r.output).toBeLessThanOrEqual(1);
        }
      });

      it('thinks aloud for a few lines when that is the shape', () => {
        const text = lang.samples[1]?.text ?? '';
        for (let seed = 0; seed < 6; seed++) {
          const first = blocks(
            lang.flavor(text, { dose: 'medium', seed, shape: 'think' }).output,
          )[0];
          const lines = (first ?? '').split('\n');
          expect(lines.length, first).toBeGreaterThanOrEqual(2);
          for (const l of lines) expect(l, first).toMatch(/^> /);
        }
      });

      it('puts emoji only at the end of lines, never on a line that hands the text over', () => {
        let decorated = 0;
        for (const s of lang.samples) {
          for (let i = 0; i < 20; i++) {
            const r = lang.flavor(s.text, { dose: 'medium', seed: lang.seedFor(s.text, i) });
            const added = r.applied
              .filter((h) => h.rule === 'opening' || h.rule === 'ending')
              .flatMap((h) => h.samples);
            for (const line of added) {
              if (/\p{Extended_Pictographic}/u.test(line)) decorated++;
              expect(line, line).not.toMatch(/[:：]\s*\p{Extended_Pictographic}/u);
            }
          }
        }
        expect(decorated).toBeGreaterThan(0);
      });
    });
  }
});
