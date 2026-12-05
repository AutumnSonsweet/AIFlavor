import { describe, expect, it } from 'vitest';
import { restore } from '../../../src/engine/core/doc';
import {
  buildDoc,
  countWords,
  findProtected,
  hasLatin,
  protect,
  splitSentences,
} from '../../../src/engine/en/segment';

const spans = (text: string) => findProtected(text).map((s) => s.text.trim());
/** Split a line the way the engine does, with protected regions put back. */
const sentences = (text: string) => {
  const { work, slots } = protect(text);
  return splitSentences(work).map((s) => restore(s.body + s.end, slots).trim());
};

describe('findProtected', () => {
  it('finds links without the punctuation after them', () => {
    expect(spans('See https://example.com/a?b=1. Then go.')).toEqual(['https://example.com/a?b=1']);
    expect(spans('Try www.example.org, it works')).toEqual(['www.example.org']);
    expect(spans('(https://example.com/x)')).toEqual(['https://example.com/x']);
  });

  it('finds emails, handles and hashtags', () => {
    expect(spans('Mail sam@example.com or ping @sam_k about #Friday')).toEqual([
      'sam@example.com',
      '@sam_k',
      '#Friday',
    ]);
  });

  it('finds money, decimals, percentages, times, dates and ordinals', () => {
    expect(spans('It was $3.50, up 12.5% since 2024')).toEqual(['$3.50', '12.5%', '2024']);
    expect(spans('Meet at 9:30am on 2026-12-04 or 12/04')).toEqual([
      '9:30am',
      '2026-12-04',
      '12/04',
    ]);
    expect(spans('the 21st time in the 90s, 1,200 people')).toEqual(['21st', '90s', '1,200']);
  });

  it('finds quotes and code', () => {
    expect(spans('He said "I am fine." and left')).toEqual(['"I am fine."']);
    expect(spans('She said “no” twice')).toEqual(['“no”']);
    expect(spans('Run `npm test` first')).toEqual(['`npm test`']);
    expect(spans('```\nuse this\n```')).toEqual(['```\nuse this\n```']);
  });

  it('keeps apostrophes inside curly single quotes', () => {
    expect(spans('She wrote ‘I don’t know’ on it')).toEqual(['‘I don’t know’']);
  });

  it('protects straight single quotes but not apostrophes', () => {
    expect(spans("He called it 'fine' and left")).toEqual(["'fine'"]);
    expect(spans("'Quoted' at the start")).toEqual(["'Quoted'"]);
    expect(spans("Line one.\n'Quoted' on line two")).toEqual(["'Quoted'"]);
    expect(spans("I don't think it's the dogs' bowls")).toEqual([]);
  });

  it('never swallows a line break', () => {
    for (const span of findProtected('One.\n\'Two\' three.\n"Four" five.')) {
      expect(span.text).not.toContain('\n');
    }
  });
});

describe('splitSentences', () => {
  it('splits on . ! ? and keeps the end marks', () => {
    expect(sentences('It rained. I stayed in! Did you? Fine.')).toEqual([
      'It rained.',
      'I stayed in!',
      'Did you?',
      'Fine.',
    ]);
  });

  it('does not split after titles, initials or e.g.', () => {
    expect(sentences('Dr. Patel saw Mr. Lee at 3. Then J. K. Rowling arrived.')).toEqual([
      'Dr. Patel saw Mr. Lee at 3.',
      'Then J. K. Rowling arrived.',
    ]);
    expect(sentences('Bring fruit, e.g. Apples or pears. Thanks.')).toEqual([
      'Bring fruit, e.g. Apples or pears.',
      'Thanks.',
    ]);
    expect(sentences('We moved to the U.S. Army base.')).toEqual([
      'We moved to the U.S. Army base.',
    ]);
    expect(sentences('It opens Jan. 5 at noon.')).toEqual(['It opens Jan. 5 at noon.']);
  });

  it('survives decimals, versions and file names', () => {
    expect(sentences('It took 3.5 hours with Node.js v2.0 installed. Done.')).toEqual([
      'It took 3.5 hours with Node.js v2.0 installed.',
      'Done.',
    ]);
  });

  it('only ends at a.m. when a capital follows', () => {
    expect(sentences('I left at 9 a.m. and came back.')).toEqual([
      'I left at 9 a.m. and came back.',
    ]);
    expect(sentences('I left at 9 a.m. The bus was late.')).toEqual([
      'I left at 9 a.m.',
      'The bus was late.',
    ]);
  });

  it('keeps an ellipsis inside a sentence when it carries on in lowercase', () => {
    expect(sentences('And then... nothing. Wait... What?')).toEqual([
      'And then... nothing.',
      'Wait...',
      'What?',
    ]);
  });

  it('keeps closing brackets with the sentence', () => {
    expect(sentences('It was cold (very cold.) We left.')).toEqual([
      'It was cold (very cold.)',
      'We left.',
    ]);
  });

  it('does not split inside protected quotes', () => {
    expect(sentences('He said "Go home. Now." I stayed.')).toEqual([
      'He said "Go home. Now." I stayed.',
    ]);
  });

  it('marks sentences with three or more words as eligible', () => {
    const parts = splitSentences('Hi there. This one counts. Okay.');
    expect(parts.map((s) => s.eligible)).toEqual([false, true, false]);
  });
});

describe('buildDoc', () => {
  it('treats salutations and sign-offs as inert paragraphs', () => {
    const doc = buildDoc('Hi Dana,\nI am sick and staying home today.\nThanks,\nSam');
    expect(doc.paragraphs.map((p) => p.inert)).toEqual([true, false, true, true]);
  });
});

describe('word helpers', () => {
  it('counts words and spots Latin text', () => {
    expect(countWords("I don't know, 3 times")).toBe(4);
    expect(hasLatin('写了 OK')).toBe(true);
    expect(hasLatin('只有中文。')).toBe(false);
    expect(hasLatin('a 1')).toBe(false);
  });
});
