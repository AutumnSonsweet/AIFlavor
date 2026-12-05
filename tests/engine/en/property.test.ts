import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { prepare } from '../../../src/engine/core/doc';
import { DOSES, flavor, STYLE_IDS } from '../../../src/engine/en';
import { VOCAB } from '../../../src/engine/en/data/vocab';
import { CONTRACTIONS } from '../../../src/engine/en/data/words';
import { findProtected } from '../../../src/engine/en/segment';

const pua = String.fromCodePoint(0xe000);

/** Pieces that hit every corner of the English segmenter and rules. */
const FRAGMENTS = [
  'I think',
  'i think',
  'I THINK',
  'important',
  'unimportant',
  'an important',
  'a weird',
  'a fun',
  'an interesting idea',
  'a big',
  'use',
  'user',
  'misuse',
  're-use',
  'used to',
  'the use of',
  'a lot of',
  'lots of',
  'very',
  'very much',
  "I'm sorry",
  'I’m sorry',
  "don't",
  "it's been",
  "it's",
  "I'd been",
  "dogs' bowls",
  'But',
  'but',
  'So',
  'Also',
  'The',
  'the',
  'This soup is my recipe',
  'is',
  'was',
  'Sam',
  'NASA',
  'Hi Dana,',
  'Thanks,',
  'Dr.',
  'Mr.',
  'e.g.',
  'U.S.',
  'a.m.',
  'J. K.',
  'etc.',
  '...',
  '…',
  '.',
  '!',
  '?',
  ',',
  ';',
  ':',
  '—',
  '-',
  '"',
  "'",
  '’',
  '“',
  '”',
  '"quoted words"',
  '“curly quote”',
  "'single'",
  '‘I don’t know’',
  '`code`',
  '```\nuse this\n```',
  'https://example.com/a?b=1',
  'www.example.org',
  'sam@example.com',
  '@sam_k',
  '#weekend',
  '12.5%',
  '$3.50',
  '1,200',
  '9:30am',
  '2026-12-04',
  '21st',
  '3.5',
  'v2.0',
  'Node.js',
  '😀',
  '👨‍👩‍👧',
  '✅',
  '中文',
  '我觉得很重要',
  ' ',
  '  ',
  '\n',
  '\n\n',
  '\r\n',
  '\t',
  '**',
  pua,
  'undefined',
  'null',
  'NaN',
  'lol',
  'haha',
  '!!!',
  '?!',
  'The sign said',
  'Furthermore,',
];

/** Laughter the tidy rule may drop, since a model would never type it. */
const MAY_DROP = new Set(['lol', 'lmao', 'haha', 'hehe']);

const mixed = fc.array(fc.constantFrom(...FRAGMENTS), { maxLength: 60 }).map((xs) => xs.join(' '));
const tight = fc.array(fc.constantFrom(...FRAGMENTS), { maxLength: 40 }).map((xs) => xs.join(''));
const words = fc
  .array(fc.stringMatching(/^[A-Za-z]{1,10}$/), { maxLength: 40 })
  .map((xs) => `${xs.join(' ')}.`);

const inputs = fc.oneof(
  mixed,
  tight,
  words,
  fc.string({ unit: 'grapheme', maxLength: 200 }),
  fc.string({ unit: 'binary-ascii', maxLength: 200 }),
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

/** Words any rule may rewrite: vocab phrases, contractions and what they stand next to. */
const REWRITABLE = new Set(
  [...VOCAB.flatMap((e) => e.from.split(' ')), ...Object.keys(CONTRACTIONS), 'a', 'an'].map((w) =>
    w.toLowerCase(),
  ),
);

const wordList = (text: string) =>
  (text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? []).map((w) => w.toLowerCase().replace(/’/g, "'"));

describe('English flavor properties', () => {
  it('never throws and always returns a sane result', () => {
    fc.assert(
      fc.property(inputs, opts, (text, o) => {
        const r = flavor(text, o);
        expect(typeof r.output).toBe('string');
        expect(Number.isFinite(r.score)).toBe(true);
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(99.9);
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
          expect(output).toContain(span.text.trim());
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
        for (const ch of flavor(text, o).output) {
          const cp = ch.codePointAt(0) ?? 0;
          if (cp >= 0xe000 && cp <= 0xf8ff) expect(text).toContain(ch);
        }
      }),
      runs,
    );
  });

  it('never rewrites inside a word: every other word of the input survives', () => {
    fc.assert(
      fc.property(fc.oneof(mixed, words), opts, (text, o) => {
        const out = new Set(wordList(flavor(text, o).output));
        for (const w of wordList(prepare(text).text)) {
          if (!REWRITABLE.has(w) && !MAY_DROP.has(w)) expect(out.has(w), w).toBe(true);
        }
      }),
      runs,
    );
  });

  it('keeps a and an in agreement with the words it swapped in', () => {
    fc.assert(
      fc.property(mixed, opts, (text, o) => {
        const { output, applied } = flavor(text, o);
        const swapped = (applied.find((h) => h.rule === 'vocab')?.samples ?? []).map(
          (s) => s.split('→')[1] ?? '',
        );
        for (const rep of swapped) {
          const first = /^[A-Za-z]+/.exec(rep)?.[0];
          if (!first || /^(?:a|an)$/i.test(first)) continue;
          const wrong = /^[aeiou]/i.test(first) ? 'a' : 'an';
          // The input itself may carry the wrong article elsewhere; only count new ones.
          const re = new RegExp(`(?:^|[^A-Za-z])${wrong} ${first}\\b`, 'gi');
          expect((output.match(re) ?? []).length).toBeLessThanOrEqual(
            (text.match(re) ?? []).length,
          );
        }
      }),
      runs,
    );
  });

  it('only capitalises the start of what it inserts, never lowercases names', () => {
    fc.assert(
      fc.property(mixed, opts, (text, o) => {
        const { output } = flavor(text, o);
        for (const name of ['Sam', 'NASA', 'Dana']) {
          const before = (text.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length;
          const after = (output.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length;
          expect(after).toBeGreaterThanOrEqual(before);
        }
      }),
      runs,
    );
  });
});
