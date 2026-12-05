import { describe, expect, it } from 'vitest';
import { easeOutCubic, formatScore, noteFor, rawNoteFor } from '../../src/ui/meter';
import { EN_STRINGS } from '../../src/ui/strings/en';
import { ZH_STRINGS } from '../../src/ui/strings/zh';

describe('formatScore', () => {
  it('always shows one decimal', () => {
    expect(formatScore(0)).toBe('0.0');
    expect(formatScore(97.3)).toBe('97.3');
    expect(formatScore(42)).toBe('42.0');
  });

  it('never shows NaN or goes past 99.9', () => {
    expect(formatScore(Number.NaN)).toBe('0.0');
    expect(formatScore(Number.POSITIVE_INFINITY)).toBe('0.0');
    expect(formatScore(120)).toBe('99.9');
    expect(formatScore(-5)).toBe('0.0');
  });
});

describe('noteFor', () => {
  for (const strings of [ZH_STRINGS, EN_STRINGS]) {
    it(`has a line for every range (${strings.lang})`, () => {
      const notes = strings.notes;
      expect(noteFor(99.9, notes)).toBe(notes.max);
      expect(noteFor(95, notes)).toBe(notes.t90);
      expect(noteFor(75, notes)).toBe(notes.t70);
      expect(noteFor(50, notes)).toBe(notes.t40);
      expect(noteFor(25, notes)).toBe(notes.t20);
      expect(noteFor(10, notes)).toBe(notes.low);
      for (const line of Object.values(notes)) expect(line.length).toBeGreaterThan(0);
      expect(noteFor(Number.NaN, notes)).toBe('');
    });
  }

  it('keeps the zh joke about the last 0.1%', () => {
    expect(noteFor(99.9, ZH_STRINGS.notes)).toContain('0.1% 人味');
    expect(noteFor(99.9, EN_STRINGS.notes)).toContain('0.1%');
  });
});

describe('easeOutCubic', () => {
  it('starts at 0, ends at 1 and clamps', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});

describe('rawNoteFor', () => {
  it('reads the text as written, and says what the number is not', () => {
    expect(rawNoteFor(5, ZH_STRINGS.raw)).toBe(ZH_STRINGS.raw.low);
    expect(rawNoteFor(25, ZH_STRINGS.raw)).toBe(ZH_STRINGS.raw.t20);
    expect(rawNoteFor(55, EN_STRINGS.raw)).toBe(EN_STRINGS.raw.t40);
    expect(rawNoteFor(80, EN_STRINGS.raw)).toBe(EN_STRINGS.raw.t70);
    for (const note of [ZH_STRINGS.raw.t20, ZH_STRINGS.raw.t40, ZH_STRINGS.raw.t70])
      expect(note).toContain('不看是谁写的');
  });
});
