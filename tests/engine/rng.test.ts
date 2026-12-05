import { describe, expect, it } from 'vitest';
import { fnv1a, mulberry32, ruleRng, seedFor } from '../../src/engine/core/rng';

describe('fnv1a', () => {
  it('matches the reference values', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('returns an unsigned 32-bit integer for any text', () => {
    for (const t of ['味精', '😀😀', 'x'.repeat(10000)]) {
      const h = fnv1a(t);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 32);
    }
  });
});

describe('seedFor', () => {
  it('is the hash plus the number of extra scoops', () => {
    expect(seedFor('请假条', 0)).toBe(fnv1a('请假条'));
    expect(seedFor('请假条', 3)).toBe((fnv1a('请假条') + 3) >>> 0);
  });

  it('wraps around instead of overflowing', () => {
    const h = fnv1a('a');
    expect(seedFor('a', 2 ** 32 - h)).toBe(0);
  });

  it('treats a bad attempt count as zero', () => {
    expect(seedFor('a', Number.NaN)).toBe(fnv1a('a'));
  });
});

describe('mulberry32', () => {
  it('gives the same sequence for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('stays inside [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('int, pick and shuffle stay in range', () => {
    const r = mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const n = r.int(5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
    }
    expect(r.int(0)).toBe(0);
    expect(['a', 'b', 'c']).toContain(r.pick(['a', 'b', 'c']));
    expect(() => r.pick([])).toThrow();
    const items = [1, 2, 3, 4, 5, 6];
    const shuffled = r.shuffle(items);
    expect(shuffled.slice().sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('gives each rule its own stream', () => {
    expect(ruleRng(1, 'vocab').next()).not.toBe(ruleRng(1, 'dash').next());
    expect(ruleRng(1, 'vocab').next()).toBe(ruleRng(1, 'vocab').next());
  });
});
