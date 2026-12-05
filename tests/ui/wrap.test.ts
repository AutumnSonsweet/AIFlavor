import { describe, expect, it } from 'vitest';
import {
  clip,
  clipWords,
  layoutText,
  NO_END,
  NO_START,
  tokenize,
  wrapLine,
} from '../../src/ui/wrap';

/** Every unit is one wide, so a width of 5 means five characters per line. */
const mono = (s: string) => Array.from(s).length;

describe('tokenize', () => {
  it('keeps Latin words, emoji sequences and flags whole', () => {
    expect(tokenize('我用Vite写的')).toEqual(['我', '用', 'Vite', '写', '的']);
    expect(tokenize('一家👨‍👩‍👧人')).toEqual(['一', '家', '👨‍👩‍👧', '人']);
    expect(tokenize('🇨🇳加油')).toEqual(['🇨🇳', '加', '油']);
    expect(tokenize('👍🏽好')).toEqual(['👍🏽', '好']);
  });
});

describe('wrapLine', () => {
  it('breaks Chinese text by character', () => {
    expect(wrapLine('一二三四五六七八九十', 5, mono)).toEqual(['一二三四五', '六七八九十']);
  });

  it('never starts a line with closing punctuation', () => {
    const lines = wrapLine('一二三四五，六七八九。', 5, mono);
    for (const line of lines) expect(NO_START.includes(Array.from(line)[0] ?? '')).toBe(false);
    expect(lines).toEqual(['一二三四', '五，六七八', '九。']);
  });

  it('never ends a line with an opening mark', () => {
    const lines = wrapLine('一二三四“五六七”', 5, mono);
    for (const line of lines) {
      const chars = Array.from(line);
      expect(NO_END.includes(chars[chars.length - 1] ?? '')).toBe(false);
    }
    expect(lines).toEqual(['一二三四', '“五六七”']);
  });

  it('handles a run of closing marks at the break', () => {
    const lines = wrapLine('一二三四五。”六', 5, mono);
    for (const line of lines) expect(NO_START.includes(Array.from(line)[0] ?? '')).toBe(false);
    expect(lines.join('')).toBe('一二三四五。”六');
  });

  it('splits a word that is wider than the line', () => {
    expect(wrapLine('abcdefghij', 4, mono).join('')).toBe('abcdefghij');
  });

  it('drops spaces at the start of a new line', () => {
    expect(wrapLine('aaaa bbbb', 4, mono)).toEqual(['aaaa', 'bbbb']);
  });

  it('keeps every character for random-ish input', () => {
    const text = '首先，王老师您好！我是“林小满”。这——至关重要…（真的）😀👍🏽 Hello world.';
    for (let width = 3; width < 20; width++) {
      expect(wrapLine(text, width, mono).join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''));
    }
  });
});

describe('clip', () => {
  it('adds an ellipsis only when it cuts', () => {
    expect(clip('一二三', 5)).toBe('一二三');
    expect(clip('一二三四五六', 5)).toBe('一二三四五…');
    expect(clip('😀😀😀', 2)).toBe('😀😀…');
  });
});

describe('layoutText', () => {
  it('drops Markdown markers and keeps whole bold lines bold', () => {
    const lines = layoutText('开场。\n\n**1. 核心观点**\n正文**有**点长', 40, mono);
    expect(lines.map((l) => l.text)).toEqual(['开场。', '1. 核心观点', '正文有点长']);
    expect(lines.map((l) => l.bold)).toEqual([false, true, false]);
    expect(lines[1]?.gap).toBeGreaterThan(0);
    expect(lines[2]?.gap).toBe(0);
  });
});

describe('English on the share image', () => {
  const sentence =
    'Furthermore, it is important to note that the slides for Thursday are in the shared folder.';

  it('breaks between words, never inside one', () => {
    for (let width = 12; width < 60; width += 7) {
      const lines = wrapLine(sentence, width, mono);
      expect(lines.join(' ')).toBe(sentence);
      for (const line of lines) {
        expect(line).toBe(line.trim());
        if (line.length > width) expect(line).not.toContain(' ');
      }
    }
  });

  it('keeps a contraction and a hyphenated word on one line', () => {
    const text = "I don't know about fast-paced.";
    const lines = wrapLine(text, 12, mono);
    expect(lines).toEqual(["I don't know", 'about', 'fast-paced.']);
    expect(lines.join(' ')).toBe(text);
  });
});

describe('clipWords', () => {
  it('leaves short text alone', () => {
    expect(clipWords('Short and sweet.', 40)).toBe('Short and sweet.');
  });

  it('cuts at the last space before the limit', () => {
    expect(clipWords('I woke up with a fever today', 18)).toBe('I woke up with a…');
    expect(clipWords('I woke up with a fever today', 16)).toBe('I woke up with a…');
  });

  it('drops trailing punctuation before the ellipsis', () => {
    expect(clipWords('Thanks, Dana. See you soon', 14)).toBe('Thanks, Dana…');
  });

  it('cuts hard when a single word is longer than the limit', () => {
    expect(clipWords('Supercalifragilistic', 5)).toBe('Super…');
  });

  it('never goes over the limit plus the ellipsis', () => {
    const text = 'The quick brown fox jumps over the lazy dog. '.repeat(20);
    for (let max = 5; max < 200; max += 13) {
      const out = clipWords(text, max);
      expect(Array.from(out).length).toBeLessThanOrEqual(max + 1);
      expect(out.endsWith('…')).toBe(true);
      expect(text.startsWith(out.slice(0, -1))).toBe(true);
    }
  });
});
