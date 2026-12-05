import { describe, expect, it } from 'vitest';
import {
  articleFor,
  dropComma,
  findAll,
  fixArticle,
  lowerFirst,
  matchCase,
  phraseRegex,
} from '../../../src/engine/en/text';

const hits = (text: string, phrase: string | string[]) =>
  findAll(text, phraseRegex(phrase)).map((h) => h.text);

describe('phraseRegex', () => {
  it('matches whole words only', () => {
    expect(hits('use the user, misuse it, re-use it, use-case, use', 'use')).toEqual([
      'use',
      'use',
    ]);
    expect(hits('unimportant but important', 'important')).toEqual(['important']);
  });

  it('ignores case and lets spaces and apostrophes vary', () => {
    expect(hits('A LOT of  Lots', 'a lot of')).toEqual(['A LOT of']);
    expect(hits("I’m sorry. I'm sorry.", "i'm sorry")).toEqual(['I’m sorry', "I'm sorry"]);
    expect(hits('a lot\nof it', 'a lot of')).toEqual(['a lot\nof']);
  });

  it('prefers the longest phrase in a list', () => {
    expect(hits('very important', ['important', 'very important'])).toEqual(['very important']);
  });

  it('does not touch possessives or contractions', () => {
    expect(hits("the plan's end", 'plan')).toEqual([]);
  });
});

describe('matchCase', () => {
  it('copies capitals from the original', () => {
    expect(matchCase('important', 'crucial')).toBe('crucial');
    expect(matchCase('Important', 'crucial')).toBe('Crucial');
    expect(matchCase('IMPORTANT', 'crucial')).toBe('CRUCIAL');
    expect(matchCase('I think', 'I firmly believe')).toBe('I firmly believe');
    expect(matchCase('i think', 'I firmly believe')).toBe('I firmly believe');
  });
});

describe('lowerFirst', () => {
  it('lowercases plain words', () => {
    expect(lowerFirst('The cat sat.')).toBe('the cat sat.');
    expect(lowerFirst("It's late.")).toBe("it's late.");
    expect(lowerFirst('Significant news.')).toBe('significant news.');
  });

  it('leaves I, names, acronyms and unknown words alone', () => {
    expect(lowerFirst('I left.')).toBe('I left.');
    expect(lowerFirst("I'm here.")).toBe("I'm here.");
    expect(lowerFirst('Sam called.')).toBe('Sam called.');
    expect(lowerFirst('NASA called.')).toBe('NASA called.');
    expect(lowerFirst('Priya knows.')).toBe('Priya knows.');
    expect(lowerFirst('iPhone died.')).toBe('iPhone died.');
  });
});

describe('articles', () => {
  it('picks a or an by sound', () => {
    expect(articleFor('crucial')).toBe('a');
    expect(articleFor('intriguing')).toBe('an');
    expect(articleFor('hour')).toBe('an');
    expect(articleFor('honest')).toBe('an');
    expect(articleFor('unique')).toBe('a');
    expect(articleFor('one')).toBe('a');
    expect(articleFor('useful')).toBe('a');
    expect(articleFor('umbrella')).toBe('an');
  });

  it('fixes the article right before a swap, keeping its case', () => {
    expect(fixArticle('it was an ', 'crucial')).toBe('it was a ');
    expect(fixArticle('it was a ', 'intriguing')).toBe('it was an ');
    expect(fixArticle('An ', 'crucial')).toBe('A ');
    expect(fixArticle('A ', 'enriching')).toBe('An ');
    expect(fixArticle('a ', 'significant')).toBe('a ');
  });

  it('leaves words that only end in a alone', () => {
    expect(fixArticle('a banana ', 'intriguing')).toBe('a banana ');
    expect(fixArticle('Tina ', 'intriguing')).toBe('Tina ');
  });
});

describe('dropComma', () => {
  it('drops a trailing comma before punctuation or the end', () => {
    expect(dropComma('However,', ' it rained')).toBe('However,');
    expect(dropComma('However,', ', it rained')).toBe('However');
    expect(dropComma('However,', '')).toBe('However');
  });
});
