import { describe, expect, it } from 'vitest';
import { flavor } from '../../../src/engine/zh';
import { analyze, MAX_SCORE, score, sentenceLengths } from '../../../src/engine/zh/score';
import { HUMAN_SAMPLES } from '../../fixtures/human-zh';

const SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919 + 1);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const HUMAN_MAX = 40;
const HUMAN_MEAN = 25;
const FULL_MEAN = 80;
const LIGHT_RISE = 3;
const LIGHT_MAX = 60;

describe('score calibration', () => {
  // The meter follows an open-source detector, so the targets are the
  // detector's own averages on these doses, with some room.
  it('human samples read low', () => {
    const scores = HUMAN_SAMPLES.map((text) => score(text));
    for (const [i, s] of scores.entries()) expect(s, HUMAN_SAMPLES[i]).toBeLessThan(HUMAN_MAX);
    expect(mean(scores)).toBeLessThan(HUMAN_MEAN);
  });

  it('a full pack reads high', () => {
    for (const text of HUMAN_SAMPLES) {
      const scores = SEEDS.map((seed) => flavor(text, { dose: 'full', seed }).score);
      expect(mean(scores), text).toBeGreaterThan(FULL_MEAN);
    }
  });

  it('a pinch moves the reading a little', () => {
    for (const text of HUMAN_SAMPLES) {
      const avg = mean(SEEDS.map((seed) => flavor(text, { dose: 'light', seed }).score));
      expect(avg - score(text), text).toBeGreaterThan(LIGHT_RISE);
      expect(avg, text).toBeLessThan(LIGHT_MAX);
    }
  });

  it('more seasoning means a higher reading, on average', () => {
    for (const text of HUMAN_SAMPLES) {
      const avg = (dose: 'light' | 'medium' | 'full') =>
        mean(SEEDS.map((seed) => flavor(text, { dose, seed }).score));
      expect(score(text)).toBeLessThan(avg('light'));
      expect(avg('light')).toBeLessThan(avg('medium'));
      expect(avg('medium')).toBeLessThan(avg('full'));
    }
  });
});

describe('score', () => {
  it('is zero for empty text', () => {
    expect(score('')).toBe(0);
    expect(score('  \n ')).toBe(0);
  });

  it('never goes past 99.9', () => {
    const heavy = flavor(HUMAN_SAMPLES[0] ?? '', { dose: 'full', seed: 1 }).output.repeat(20);
    expect(score(heavy)).toBeLessThanOrEqual(MAX_SCORE);
    expect(score('这是一个非常好的问题！——希望以上内容对你有所帮助！'.repeat(4))).toBe(MAX_SCORE);
  });

  it('has at most one decimal', () => {
    for (const text of HUMAN_SAMPLES) {
      const s = score(text);
      expect(Math.round(s * 10) / 10).toBe(s);
    }
  });

  it('counts the features it says it counts', () => {
    const f = analyze(
      '这是一个非常好的问题！首先，这件事至关重要——真的。\n**1. 核心观点**\n✅ 它不仅仅是吃饭，更是一种态度。你觉得这个版本怎么样？',
    );
    expect(f.boilerplate).toBeCloseTo(100 / 60);
    expect(f.softLines).toBeCloseTo(100 / 60);
    expect(f.strongConnector).toBe(1);
    expect(f.dashes).toBeCloseTo(100 / 60);
    expect(f.structure).toBe(2);
    expect(f.contrast).toBe(1);
    expect(f.slang).toBe(0);
  });

  it('counts chatty signs per hundred characters, short texts as sixty', () => {
    const f = analyze('哈哈，我今天好开心啊！！');
    expect(f.slang).toBeCloseTo(100 / 60);
    expect(f.firstPerson).toBeCloseTo(100 / 60);
    expect(f.casualPunct).toBeCloseTo(100 / 60);
  });

  it('measures sentence length in Han characters', () => {
    expect(sentenceLengths('一二三四五。一二三。\n一二！')).toEqual([5, 3, 2]);
    expect(analyze('一二三四五。一二三四五。').meanSentLen).toBe(0.5);
  });
});
