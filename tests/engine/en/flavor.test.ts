import { describe, expect, it } from 'vitest';
import { DOSES, type Dose, flavor, MAX_CHARS, score, seedFor } from '../../../src/engine/en';
import { RULES } from '../../../src/engine/en/rules';
import { SAMPLES } from '../../../src/samples/en';

const sample = SAMPLES[1]?.text ?? '';

describe('English flavor', () => {
  it('is deterministic for the same text, dose and seed', () => {
    for (const dose of DOSES) {
      expect(flavor(sample, { dose, seed: 99 })).toEqual(flavor(sample, { dose, seed: 99 }));
    }
  });

  it('gives a different result on another try', () => {
    const outputs = new Set<string>();
    for (let attempt = 0; attempt < 6; attempt++) {
      outputs.add(flavor(sample, { dose: 'full', seed: seedFor(sample, attempt) }).output);
    }
    expect(outputs.size).toBeGreaterThan(1);
  });

  it('only runs the rules a dose allows', () => {
    const light = ['tidy', 'vocab', 'greeting', 'connectors', 'opening', 'ending'];
    const allowed: Record<Dose, string[]> = {
      light,
      medium: [...light, 'scene', 'inserts', 'headings', 'layout', 'summary', 'pieces'],
      full: RULES.map((r) => r.id),
    };
    for (const s of SAMPLES) {
      for (const dose of DOSES) {
        for (let seed = 0; seed < 10; seed++) {
          for (const hit of flavor(s.text, { dose, seed }).applied) {
            expect(allowed[dose]).toContain(hit.rule);
          }
        }
      }
    }
  });

  it('the whole packet, with a spoonful on top, can fire every rule', () => {
    const fired = new Set<string>();
    const chatty = 'lol that was close!!! I have a meeting today, and the room is small.';
    for (const text of [...SAMPLES.map((s) => s.text), chatty]) {
      for (let seed = 0; seed < 40; seed++) {
        const spoons = [{ seed: seed + 1000, stir: seed % 2 === 0 }];
        for (const hit of flavor(text, { dose: 'full', seed, spoons }).applied) fired.add(hit.rule);
      }
    }
    expect([...fired].sort()).toEqual(RULES.map((r) => r.id).sort());
  });

  it('the whole packet is heavy: most sentences get touched', () => {
    for (const s of SAMPLES) {
      for (let seed = 0; seed < 10; seed++) {
        const { output, applied } = flavor(s.text, { dose: 'full', seed });
        const count = (id: string) => applied.find((h) => h.rule === id)?.count ?? 0;
        expect(count('connectors'), s.id).toBeGreaterThanOrEqual(2);
        expect(count('vocab') + count('formal'), s.id).toBeGreaterThanOrEqual(4);
        // A post's hook and hashtags count: they are canned lines too.
        const framed = count('opening') + count('ending') + count('summary') + count('pieces');
        expect(framed, s.id).toBeGreaterThanOrEqual(3);
        expect(output.length, s.id).toBeGreaterThan(s.text.length * 1.4);
      }
    }
  });

  it('a pinch stays a pinch', () => {
    for (const s of SAMPLES) {
      const { output, applied } = flavor(s.text, { dose: 'light', seed: 7 });
      expect(output.length, s.id).toBeLessThan(s.text.length * 1.3);
      expect(
        applied.reduce((n, h) => n + h.count, 0),
        s.id,
      ).toBeLessThanOrEqual(6);
      expect(output, s.id).not.toMatch(/\*\*|—|###/);
    }
  });

  it('opens an email with the obligatory pleasantry', () => {
    const email = SAMPLES.find((s) => s.id === 'sick')?.text ?? '';
    const { output } = flavor(email, { dose: 'medium', seed: 1 });
    expect(output).toMatch(
      /Hi Dana,\n\nI hope (?:this (?:message|email) finds you well|you're having a wonderful week)\./,
    );
  });

  it('leaves links, numbers, quotes, handles and code untouched', () => {
    const text =
      'I think "a lot of problems" is very important, see https://example.com/a?b=1. It grew 12.5% to $3,400 on 2026-12-04 at 9:30am. Ping @sam_k about #bigplans. Run `use strict` because it is weird.';
    for (const dose of DOSES) {
      for (let seed = 0; seed < 10; seed++) {
        const { output } = flavor(text, { dose, seed });
        for (const keep of [
          '"a lot of problems"',
          'https://example.com/a?b=1',
          '12.5%',
          '$3,400',
          '2026-12-04',
          '9:30am',
          '@sam_k',
          '#bigplans',
          '`use strict`',
        ]) {
          expect(output).toContain(keep);
        }
      }
    }
  });

  it('flags truncation past the limit', () => {
    const long = `${'This is a sentence. '.repeat(Math.ceil(MAX_CHARS / 20))}One more.`;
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
    const r = flavor(sample, { dose: 'extra' as Dose, seed: Number.NaN });
    expect(r.output.length).toBeGreaterThan(0);
    expect(Number.isFinite(r.score)).toBe(true);
  });

  it('scores its own output', () => {
    for (const dose of DOSES) {
      const r = flavor(sample, { dose, seed: 5 });
      expect(r.score).toBe(score(r.output));
    }
  });

  it('leaves Chinese text alone', () => {
    const { output, applied } = flavor('今天很开心。我们一起去吃饭。', { dose: 'full', seed: 1 });
    expect(applied.filter((h) => !['opening', 'ending', 'summary'].includes(h.rule))).toEqual([]);
    expect(output).toContain('今天很开心。我们一起去吃饭。');
  });
});
