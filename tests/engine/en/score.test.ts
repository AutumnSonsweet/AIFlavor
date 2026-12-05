import { describe, expect, it } from 'vitest';
import { flavor } from '../../../src/engine/en';
import { analyze, MAX_SCORE, score } from '../../../src/engine/en/score';
import { SAMPLES } from '../../../src/samples/en';
import { HUMAN_SAMPLES } from '../../fixtures/human-en';

const SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919 + 1);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
// Fakespot itself puts one of these at 96%, so the ceiling has some room.
const HUMAN_MAX = 45;
const HUMAN_MEAN = 25;
// Fakespot's own averages: about 19% for the originals, 40% for a pinch, 99% for the whole packet.
const FULL_MEAN = 80;
const LIGHT_RISE = 3;
// A canned line weighs a lot in a 60-word email; the detector agrees on most of them.
const LIGHT_MAX = 80;

describe('English score calibration', () => {
  // The meter follows an open-source detector, so the targets are the
  // detector's own averages on these doses, with some room.
  it('human samples read low', () => {
    const scores = HUMAN_SAMPLES.map((text) => score(text));
    for (const [i, s] of scores.entries()) expect(s, HUMAN_SAMPLES[i]).toBeLessThan(HUMAN_MAX);
    expect(mean(scores)).toBeLessThan(HUMAN_MEAN);
  });

  it('the whole packet reads high', () => {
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
    const doses = { light: [] as number[], medium: [] as number[], full: [] as number[] };
    for (const text of HUMAN_SAMPLES) {
      const avg = (dose: 'light' | 'medium' | 'full') =>
        mean(SEEDS.map((seed) => flavor(text, { dose, seed }).score));
      const [light, medium, full] = [avg('light'), avg('medium'), avg('full')];
      expect(score(text)).toBeLessThan(light);
      expect(light).toBeLessThan(medium);
      expect(medium).toBeLessThan(full);
      doses.light.push(light);
      doses.medium.push(medium);
      doses.full.push(full);
    }
    expect(mean(doses.medium)).toBeLessThan(mean(doses.full));
  });

  it('reads pinch < spoonful < whole packet on every sample', () => {
    for (const { id, text } of SAMPLES) {
      const avg = (dose: 'light' | 'medium' | 'full') =>
        mean(SEEDS.map((seed) => flavor(text, { dose, seed }).score));
      const [light, medium, full] = [avg('light'), avg('medium'), avg('full')];
      expect(score(text), id).toBeLessThan(light);
      expect(light, id).toBeLessThan(medium);
      expect(medium, id).toBeLessThan(full);
    }
  });
});

describe('English score', () => {
  it('is zero for empty text', () => {
    expect(score('')).toBe(0);
    expect(score('  \n ')).toBe(0);
  });

  it('never goes past 99.9 and keeps one decimal', () => {
    const heavy = flavor(HUMAN_SAMPLES[0] ?? '', { dose: 'full', seed: 1 }).output.repeat(20);
    expect(score(heavy)).toBeLessThanOrEqual(MAX_SCORE);
    const canned =
      "**1. Overview**\n✅ Certainly! Here's a breakdown of the key points:\n✅ I hope this helps! Let me know if you have any other questions.\n\n";
    expect(score(canned.repeat(6))).toBe(MAX_SCORE);
    for (const text of HUMAN_SAMPLES) {
      const s = score(text);
      expect(Math.round(s * 10) / 10).toBe(s);
    }
  });

  it('counts the features it says it counts', () => {
    // Under 40 words, so every "per 100 words" count is 2.5 per hit.
    const f = analyze(
      "Great question! Firstly, this is crucial—truly.\n**1. Overview**\n✅ It's not just soup, but a way of life. Okay, let me take a look.",
    );
    expect(f.boilerplate).toBe(2.5);
    expect(f.softLines).toBe(2.5);
    expect(f.strongConnector).toBe(1);
    expect(f.connectors).toBe(2.5);
    expect(f.dashes).toBe(2.5);
    expect(f.emoji).toBe(1);
    expect(f.structure).toBe(1);
    expect(f.contrast).toBe(1);
  });

  it('does not count AI words inside other words', () => {
    expect(analyze('The journeyman delved nowhere; crucially, nothing.').aiWords).toBe(2.5);
  });

  it('reads a lowercase i as casual, a capital I as not', () => {
    expect(analyze('i think so and i am sure').casual).toBe(5);
    expect(analyze('I think so and I am sure').casual).toBe(0);
  });

  it('reads uniform sentence lengths as more machine-like', () => {
    expect(analyze('One two three. Four five six. Seven eight nine.').lengthCV).toBe(0);
    expect(analyze('One. Two three four five six seven eight. Nine ten.').lengthCV).toBeGreaterThan(
      0.5,
    );
    expect(analyze('Just one sentence.').lengthCV).toBe(1);
  });
});
