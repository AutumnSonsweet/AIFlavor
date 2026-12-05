import { createBank } from './bank';
import {
  buildDoc,
  eligibleSentences,
  findSpans,
  prepare,
  protectSpans,
  renderDoc,
  restore,
} from './doc';
import { room } from './frame';
import { ruleRng } from './rng';
import {
  type Dose,
  doseLevel,
  type FlavorOptions,
  type FlavorResult,
  isDose,
  type Language,
  type Plan,
  type RuleHit,
  type Spoonful,
} from './types';

const PH_BASE = 0xe000;
const PH_LAST = 0xf8ff;

/**
 * Build the flavor function for one language. The result is pure and
 * deterministic: same text, dose and seed give the same output.
 */
export function createFlavor<P extends Plan>(
  lang: Language<P>,
): (text: string, opts: FlavorOptions) => FlavorResult {
  return (text, opts) => {
    const dose: Dose = isDose(opts?.dose) ? opts.dose : 'medium';
    const seed = Number.isFinite(opts?.seed) ? opts.seed >>> 0 : 0;
    const { text: clean, truncated } = prepare(typeof text === 'string' ? text : '');
    if (!clean) return { output: '', score: 0, applied: [], truncated, styles: [], shape: '' };

    const { work, slots } = protectSpans(clean, findSpans(clean, lang.protect));
    const doc = buildDoc(work, lang.split);
    const eligible = eligibleSentences(doc).length;
    const wanted = Array.isArray(opts?.styles) ? opts.styles : [];
    const forced = wanted.filter((s, i) => lang.styles.includes(s) && wanted.indexOf(s) === i);
    // One bank for every pass, so a spoonful never repeats a line and the caps count the whole text.
    const bank = createBank(dose);
    const protectedText = (ch: string): string => {
      const cp = ch.length === 1 ? ch.charCodeAt(0) : 0;
      if (cp < PH_BASE || cp > PH_LAST) return '';
      return slots[cp - PH_BASE] ?? '';
    };
    const applied: RuleHit[] = [];
    const styles: string[] = [];
    let shape = 'classic';
    const done = new Set<string>();
    const extra = Array.isArray(opts?.spoons) ? opts.spoons : [];
    const passes: Spoonful[] = [
      { seed },
      ...extra.map((s) => ({ seed: Number.isFinite(s?.seed) ? s.seed >>> 0 : 0, stir: !!s?.stir })),
    ];

    passes.forEach(({ seed: passSeed, stir }, spoon) => {
      const plan = lang.plan({
        seed: passSeed,
        dose,
        eligible,
        text: work,
        forced: spoon === 0 ? forced.slice(0, 2) : [],
        shape: spoon === 0 ? opts?.shape : undefined,
        spoon,
        room: room(doc, dose),
        taken: [...doc.opens, ...doc.ends].map((l) => l.kind),
        stir,
      });
      for (const st of plan.styles) if (!styles.includes(st)) styles.push(st);
      if (spoon === 0 && plan.shape) shape = plan.shape;
      for (const rule of lang.rules) {
        if (doseLevel(dose) < doseLevel(rule.from)) continue;
        if (rule.once && done.has(rule.id)) continue;
        // A later spoonful is a spoonful: half of what the first seasoning may do.
        const limit = Math.ceil(rule.limit(dose, eligible) / (spoon ? 2 : 1));
        if (limit <= 0) continue;
        const samples = rule.apply(doc, {
          dose,
          rng: ruleRng(passSeed, rule.id),
          eligible,
          limit,
          plan,
          bank,
          spoon,
          protectedText,
        });
        if (samples.length > 0) {
          done.add(rule.id);
          applied.push({
            rule: rule.id,
            count: samples.length,
            samples: samples.map((s) => restore(s, slots)),
          });
        }
      }
    });

    const output = restore(renderDoc(doc), slots);
    return { output, score: lang.score(output), applied, truncated, styles, shape };
  };
}
