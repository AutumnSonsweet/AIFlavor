import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { prepare } from '../../../src/engine/core/doc';
import { DOSES, flavor, STYLE_IDS } from '../../../src/engine/zh';
import { MAY_DROP } from '../../../src/engine/zh/data/vocab';
import { findProtected } from '../../../src/engine/zh/segment';

const pua = String.fromCodePoint(0xe000);
const pua2 = String.fromCodePoint(0xf8ff);

/** Pieces that hit every corner of the segmenter and the rules. */
const FRAGMENTS = [
  '我觉得',
  '很多',
  '问题',
  '所以',
  '是',
  '这是我的书',
  '不是',
  '首先，',
  '但是',
  '以后',
  '有点儿',
  '。',
  '！',
  '？',
  '…',
  '……',
  '，',
  '、',
  '；',
  '：',
  '!',
  '?',
  '.',
  ',',
  '“',
  '”',
  '“引号里的话。”',
  '《很重要的书》',
  '「但是」',
  '"quoted"',
  '`code`',
  '```\n所以\n```',
  'https://example.com/a?b=1',
  'www.example.org',
  '12.5%',
  '2026年12月4日',
  '9:30',
  '１２３',
  '42',
  '😀',
  '👨‍👩‍👧',
  '🇨🇳',
  '✅',
  '𠀀',
  '𪚥',
  '龘',
  'ＡＢＣ',
  'Hello world',
  ' ',
  '\u{3000}',
  '\n',
  '\n\n',
  '\r\n',
  '\t',
  '**',
  '——',
  '-',
  pua,
  pua2,
  'undefined',
  'null',
  'NaN',
  '哈哈哈',
  '啊',
  '很开心',
  '没问题',
  'iPhone',
  '！！！',
  '～',
  '好好好',
];

const mixed = fc.array(fc.constantFrom(...FRAGMENTS), { maxLength: 60 }).map((xs) => xs.join(''));

const inputs = fc.oneof(
  mixed,
  fc.string({ unit: 'grapheme', maxLength: 200 }),
  fc.string({ unit: 'binary', maxLength: 200 }),
  fc.string({ unit: 'binary-ascii', maxLength: 200 }),
  fc.stringMatching(/^[0-9.%,:-]{0,40}$/),
  fc.constant(''),
);

const opts = fc.record(
  {
    dose: fc.constantFrom(...DOSES),
    seed: fc.integer({ min: 0, max: 2 ** 32 - 1 }),
    styles: fc.subarray([...STYLE_IDS, 'nope'], { maxLength: 3 }),
  },
  { requiredKeys: ['dose', 'seed'] },
);

const runs = { numRuns: 400 };

describe('flavor properties', () => {
  it('never throws and always returns a sane result', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        const r = flavor(text, o);
        expect(typeof r.output).toBe('string');
        expect(Number.isFinite(r.score)).toBe(true);
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(99.9);
        expect(Array.isArray(r.applied)).toBe(true);
      }),
      runs,
    );
  });

  it('never invents undefined, null or NaN', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        const { output } = flavor(text, o);
        for (const bad of ['undefined', 'null', 'NaN']) {
          if (!text.includes(bad)) expect(output).not.toContain(bad);
        }
      }),
      runs,
    );
  });

  it('keeps every protected region exactly as written', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        const { output } = flavor(text, o);
        for (const span of findProtected(prepare(text).text)) {
          expect(output).toContain(span.text);
        }
      }),
      runs,
    );
  });

  it('gives the same output for the same input and seed', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        expect(flavor(text, o)).toEqual(flavor(text, o));
      }),
      runs,
    );
  });

  it('does not leak placeholder characters', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        const { output } = flavor(text, o);
        for (const ch of output) {
          const cp = ch.codePointAt(0) ?? 0;
          if (cp >= 0xe000 && cp <= 0xf8ff) expect(text).toContain(ch);
        }
      }),
      runs,
    );
  });

  it('only drops what a rule may drop: every other Han character survives', () => {
    fc.assert(
      fc.property(mixed, opts, (text, o) => {
        const { output } = flavor(text, o);
        const outChars = new Set(Array.from(output));
        for (const ch of Array.from(prepare(text).text)) {
          if (/\p{Script=Han}/u.test(ch) && !MAY_DROP.includes(ch) && ch !== '是') {
            expect(outChars.has(ch)).toBe(true);
          }
        }
      }),
      runs,
    );
  });
});
