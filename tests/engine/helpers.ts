import { createBank } from '../../src/engine/core/bank';
import {
  buildDoc,
  eligibleSentences,
  findSpans,
  prepare,
  protectSpans,
  renderDoc,
  restore,
} from '../../src/engine/core/doc';
import { ruleRng } from '../../src/engine/core/rng';
import type { Dose, FlavorResult, Language, Plan, Rule } from '../../src/engine/core/types';

export interface RunOptions<P extends Plan> {
  dose?: Dose;
  seed?: number;
  limit?: number;
  /** Styles to force, as FlavorOptions.styles does. */
  styles?: string[];
  /** The shape to plan for. Classic unless a test asks for another. */
  shape?: string;
  /**
   * Fields that replace what the plan drew, e.g. { open: ['praise'] }. Emoji on
   * the added lines are off unless asked for, so the lines match their pools.
   */
  plan?: Partial<P>;
}

/** Run a single rule on its own, with a real plan and bank, and render the result. */
export function runRule<P extends Plan>(
  lang: Language<P>,
  rule: Rule<P>,
  text: string,
  opts: RunOptions<P> = {},
) {
  const { text: clean } = prepare(text);
  const { work, slots } = protectSpans(clean, findSpans(clean, lang.protect));
  const doc = buildDoc(work, lang.split);
  const eligible = eligibleSentences(doc).length;
  const dose = opts.dose ?? 'full';
  const seed = opts.seed ?? 1;
  const limit = opts.limit ?? rule.limit(dose, eligible);
  const drawn = lang.plan({
    seed,
    dose,
    eligible,
    text: work,
    forced: opts.styles ?? [],
    shape: opts.shape ?? 'classic',
  });
  const plan = { ...drawn, sparkle: false, ...opts.plan } as P;
  const bank = createBank(dose);
  const samples = rule.apply(doc, {
    dose,
    rng: ruleRng(seed, rule.id),
    eligible,
    limit,
    plan,
    bank,
    protectedText: (ch) => {
      const cp = ch.length === 1 ? ch.charCodeAt(0) : 0;
      return cp >= 0xe000 && cp <= 0xf8ff ? (slots[cp - 0xe000] ?? '') : '';
    },
  });
  return { output: restore(renderDoc(doc), slots), samples, doc, plan, bank };
}

/** Lines one output added, from the rules that add whole phrases. */
export function addedLines(r: FlavorResult, rules: readonly string[]): string[] {
  return r.applied.filter((h) => rules.includes(h.rule)).flatMap((h) => h.samples);
}

/** Mean pairwise Jaccard overlap of sets. */
export function meanJaccard(sets: ReadonlyArray<ReadonlySet<string>>): number {
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < sets.length; a++) {
    for (let b = a + 1; b < sets.length; b++) {
      const A = sets[a] as ReadonlySet<string>;
      const B = sets[b] as ReadonlySet<string>;
      const inter = [...A].filter((x) => B.has(x)).length;
      const union = new Set([...A, ...B]).size;
      sum += union > 0 ? inter / union : 0;
      pairs++;
    }
  }
  return pairs > 0 ? sum / pairs : 0;
}
