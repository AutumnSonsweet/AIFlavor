import { describe, expect, it } from 'vitest';
import type { FlavorResult } from '../../src/engine/core/types';
import * as en from '../../src/engine/en';
import * as zh from '../../src/engine/zh';
import { SAMPLES as EN_SAMPLES } from '../../src/samples/en';
import { SAMPLES as ZH_SAMPLES } from '../../src/samples/zh';
import { addedLines, meanJaccard } from './helpers';

const SEEDS = 20;
const PHRASE_RULES = ['opening', 'greeting', 'inserts', 'ending', 'summary', 'triad'];

interface Lang {
  name: string;
  flavor: (text: string, o: { dose: zh.Dose; seed: number }) => FlavorResult;
  seedFor: (text: string, attempt: number) => number;
  samples: ReadonlyArray<{ id: string; text: string }>;
  first: RegExp;
}

const LANGS: Lang[] = [
  { name: 'zh', flavor: zh.flavor, seedFor: zh.seedFor, samples: ZH_SAMPLES, first: /^首先/ },
  { name: 'en', flavor: en.flavor, seedFor: en.seedFor, samples: EN_SAMPLES, first: /^Firstly\b/ },
];

/** What an output opens with: the line above the text, the email greeting, or "none". */
function openerOf(r: FlavorResult): string {
  const hit =
    r.applied.find((h) => h.rule === 'opening') ?? r.applied.find((h) => h.rule === 'greeting');
  return hit?.samples[0] ?? 'none';
}

for (const lang of LANGS) {
  describe(`variety (${lang.name})`, () => {
    for (const dose of zh.DOSES) {
      for (const sample of lang.samples) {
        it(`${sample.id} at ${dose}: 20 scoops look different`, () => {
          const runs = Array.from({ length: SEEDS }, (_, i) =>
            lang.flavor(sample.text, { dose, seed: lang.seedFor(sample.text, i) }),
          );
          const openers = new Map<string, number>();
          for (const r of runs) openers.set(openerOf(r), (openers.get(openerOf(r)) ?? 0) + 1);
          // At least six different openings, counting "starts right away" as one.
          expect(openers.size).toBeGreaterThanOrEqual(6);
          // No canned opening in more than a fifth of the scoops.
          for (const [line, n] of openers)
            if (line !== 'none') expect(n, line).toBeLessThanOrEqual(4);
          // At least four answer styles.
          expect(new Set(runs.map((r) => r.styles[0])).size).toBeGreaterThanOrEqual(4);
          // Few outputs start with 首先 / Firstly.
          expect(runs.filter((r) => lang.first.test(r.output)).length).toBeLessThanOrEqual(5);
          // Two scoops share few of their added lines.
          const sets = runs.map((r) => new Set(addedLines(r, PHRASE_RULES)));
          expect(meanJaccard(sets)).toBeLessThan(0.15);
        });
      }
    }

    it('never repeats an added line inside one output', () => {
      for (const sample of lang.samples) {
        for (const dose of zh.DOSES) {
          for (let i = 0; i < SEEDS; i++) {
            const r = lang.flavor(sample.text, { dose, seed: lang.seedFor(sample.text, i) });
            const lines = addedLines(r, PHRASE_RULES).concat(
              r.applied.filter((h) => h.rule === 'connectors').flatMap((h) => h.samples),
            );
            expect(new Set(lines).size, lines.join(' | ')).toBe(lines.length);
          }
        }
      }
    });

    it('a pinch adds one canned line at the top or at the bottom, not both', () => {
      for (const sample of lang.samples) {
        for (let i = 0; i < SEEDS; i++) {
          const r = lang.flavor(sample.text, { dose: 'light', seed: lang.seedFor(sample.text, i) });
          const top = r.applied.filter((h) => h.rule === 'opening' || h.rule === 'greeting');
          const bottom = r.applied.filter((h) => h.rule === 'ending');
          expect(top.length + bottom.length).toBe(1);
          for (const h of [...top, ...bottom]) expect(h.count).toBe(1);
        }
      }
    });
  });
}
