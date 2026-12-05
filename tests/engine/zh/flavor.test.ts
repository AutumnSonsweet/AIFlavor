import { describe, expect, it } from 'vitest';
import { DOSES, type Dose, flavor, MAX_CHARS, score, seedFor } from '../../../src/engine/zh';
import { RULES } from '../../../src/engine/zh/rules';
import { SAMPLES } from '../../../src/samples/zh';

const sample = SAMPLES[1]?.text ?? '';

describe('flavor', () => {
  it('is deterministic for the same text, dose and seed', () => {
    for (const dose of DOSES) {
      const a = flavor(sample, { dose, seed: 99 });
      const b = flavor(sample, { dose, seed: 99 });
      expect(a).toEqual(b);
    }
  });

  it('gives a different result for another scoop', () => {
    const outputs = new Set<string>();
    for (let attempt = 0; attempt < 6; attempt++) {
      outputs.add(flavor(sample, { dose: 'full', seed: seedFor(sample, attempt) }).output);
    }
    expect(outputs.size).toBeGreaterThan(1);
  });

  it('only runs the rules a dose allows', () => {
    const light = [
      'tidy',
      'particles',
      'slang',
      'emotion',
      'vocab',
      'degree',
      'connectors',
      'opening',
      'ending',
    ];
    const allowed: Record<Dose, string[]> = {
      light,
      medium: [...light, 'scene', 'inserts', 'headings', 'layout', 'summary', 'pieces'],
      full: RULES.map((r) => r.id),
    };
    for (const dose of DOSES) {
      for (let seed = 0; seed < 10; seed++) {
        for (const hit of flavor(sample, { dose, seed }).applied) {
          expect(allowed[dose]).toContain(hit.rule);
        }
      }
    }
  });

  it('a full pack, with a spoonful on top, can fire every rule', () => {
    const fired = new Set<string>();
    const chatty = '哈哈，今天好开心啊！！我咋这么高兴呢～用iPhone拍了张照片。明天再去吧。';
    for (const text of [...SAMPLES.map((s) => s.text), chatty]) {
      for (let seed = 0; seed < 40; seed++) {
        const spoons = [{ seed: seed + 1000, stir: seed % 2 === 0 }];
        for (const hit of flavor(text, { dose: 'full', seed, spoons }).applied) fired.add(hit.rule);
      }
    }
    expect([...fired].sort()).toEqual(RULES.map((r) => r.id).sort());
  });

  it('reports hits with counts that match their samples', () => {
    const { applied } = flavor(sample, { dose: 'full', seed: 1 });
    expect(applied.length).toBeGreaterThan(0);
    for (const hit of applied) {
      expect(hit.count).toBe(hit.samples.length);
      expect(hit.count).toBeGreaterThan(0);
    }
  });

  it('keeps Markdown markers in the full output', () => {
    const outputs = Array.from({ length: 20 }, (_, seed) =>
      flavor(SAMPLES[0]?.text ?? '', { dose: 'full', seed }),
    ).map((r) => r.output);
    expect(outputs.some((o) => /\*\*1\. .+\*\*/.test(o))).toBe(true);
  });

  it('reports the styles it used, and takes the ones it is given', () => {
    const r = flavor(sample, { dose: 'medium', seed: 7, styles: ['poetic'] });
    expect(r.styles).toEqual(['poetic']);
    const two = flavor(sample, { dose: 'full', seed: 7, styles: ['blunt', 'careful', 'report'] });
    expect(two.styles).toEqual(['blunt', 'careful']);
    const unknown = flavor(sample, { dose: 'full', seed: 7, styles: ['nope'] });
    expect(unknown.styles.length).toBeGreaterThan(0);
  });

  it('keeps the same character across doses for one seed', () => {
    for (let seed = 0; seed < 10; seed++) {
      const light = flavor(sample, { dose: 'light', seed }).styles[0];
      const full = flavor(sample, { dose: 'full', seed }).styles[0];
      expect(full).toBe(light);
    }
  });

  it('leaves links, numbers, quotes and code untouched', () => {
    const text =
      '我觉得“很多问题”很重要，详见 https://example.com/a?b=1 。增长了 12.5%，所以 2026年12月4日 再说。代码是 `所以 = 很多` 。';
    for (const dose of DOSES) {
      for (let seed = 0; seed < 10; seed++) {
        const { output } = flavor(text, { dose, seed });
        for (const keep of [
          '“很多问题”',
          'https://example.com/a?b=1',
          '12.5%',
          '2026年12月4日',
          '`所以 = 很多`',
        ]) {
          expect(output).toContain(keep);
        }
      }
    }
  });

  it('flags truncation past the limit', () => {
    const long = `${'这是一句话。'.repeat(Math.ceil(MAX_CHARS / 6))}多出来的。`;
    expect(flavor(long, { dose: 'light', seed: 1 }).truncated).toBe(true);
    expect(flavor(sample, { dose: 'light', seed: 1 }).truncated).toBe(false);
  });

  it('handles empty and blank input', () => {
    for (const text of ['', '   ', '\n\n\t']) {
      expect(flavor(text, { dose: 'full', seed: 1 })).toEqual({
        output: '',
        score: 0,
        applied: [],
        truncated: false,
        styles: [],
        shape: '',
      });
    }
  });

  it('survives bad options from the outside', () => {
    const bad = { dose: 'extra' as Dose, seed: Number.NaN };
    const r = flavor(sample, bad);
    expect(r.output.length).toBeGreaterThan(0);
    expect(Number.isFinite(r.score)).toBe(true);
  });

  it('scores its own output', () => {
    for (const dose of DOSES) {
      const r = flavor(sample, { dose, seed: 5 });
      expect(r.score).toBe(score(r.output));
    }
  });

  it('normalizes Windows line breaks', () => {
    const r = flavor('第一段。\r\n第二段。', { dose: 'light', seed: 1 });
    expect(r.output).not.toContain('\r');
  });
});
