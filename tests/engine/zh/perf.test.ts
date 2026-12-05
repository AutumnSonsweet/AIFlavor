import { describe, expect, it } from 'vitest';
import { DOSES, flavor, MAX_CHARS } from '../../../src/engine/zh';
import { HUMAN_SAMPLES } from '../../fixtures/human-zh';

function longText(): string {
  let text = '';
  let i = 0;
  while (Array.from(text).length < MAX_CHARS) {
    text += `${HUMAN_SAMPLES[i % HUMAN_SAMPLES.length]}\n`;
    i++;
  }
  return Array.from(text).slice(0, MAX_CHARS).join('');
}

describe('performance', () => {
  // Timing on a busy machine can spike once; a real slowdown fails all three tries.
  it('handles 5000 characters in under 20ms', { retry: 2 }, () => {
    const text = longText();
    expect(Array.from(text)).toHaveLength(MAX_CHARS);
    for (const dose of DOSES) {
      // Warm up the JIT first, then take the median of a few runs.
      for (let i = 0; i < 3; i++) flavor(text, { dose, seed: i });
      const times: number[] = [];
      for (let i = 0; i < 9; i++) {
        const t0 = performance.now();
        flavor(text, { dose, seed: i });
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      const median = times[Math.floor(times.length / 2)] ?? Number.POSITIVE_INFINITY;
      expect(median, `${dose}: ${median.toFixed(2)}ms`).toBeLessThan(20);
    }
  });
});
