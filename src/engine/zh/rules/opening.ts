import { eligibleSentences } from '../../core/doc';
import { firstWords, openOrder, room } from '../../core/frame';
import { SHAPE_KINDS } from '../../core/shape';
import { sparkleLine, takeEmoji } from '../../core/sparkle';
import type { FrameLine, Rule } from '../../core/types';
import { OPEN, OPEN_ORDER, THINK_EGG, THINK_MORE } from '../data/styles';
import type { ZhPlan } from '../plan';
import { fill } from './fill';
import { gist, restate } from './util';

/** Thinking aloud on its own, the other lines glued into one, the request said back after. */
function compose(opens: readonly FrameLine[]): string[] {
  const of = (test: (kind: string) => boolean) =>
    openOrder(
      opens.filter((l) => test(l.kind)),
      OPEN_ORDER,
    ).map((l) => l.text);
  const think = of((k) => k === 'think');
  const glued = of((k) => k !== 'think' && k !== 'restate').join('');
  return [...think, glued, ...of((k) => k === 'restate')].filter((b) => b !== '');
}

/**
 * The top of the answer, as the plan asks: thinking aloud in a quote block,
 * then praise, a plan, a hug or a confession on one line, then the request said back.
 * An answer shaped as thinking aloud thinks for a few lines. A chatbot that likes
 * emoji ends its lines with one. A later spoonful adds to that line instead of
 * starting another one.
 */
export const opening: Rule<ZhPlan> = {
  id: 'opening',
  from: 'light',
  limit() {
    return 4;
  },
  apply(doc, { rng, plan, bank, dose, spoon }) {
    const sentences = eligibleSentences(doc);
    if (sentences.length === 0 || plan.open.length === 0) return [];
    const last = restate(gist(sentences, 'last')?.orig ?? '');
    const kinds = [...plan.open].sort((a, b) => OPEN_ORDER.indexOf(a) - OPEN_ORDER.indexOf(b));
    // One more opening line per spoonful at most.
    let space = spoon ? Math.min(1, room(doc, dose).open) : room(doc, dose).open;
    // Only one line may hand over the text with a colon.
    let colon = doc.opens.some((l) => /[：:]$/u.test(l.text));
    // Another spoonful never opens the same way as a line already there: no second 好的.
    const starts = new Set(spoon ? doc.opens.map((l) => firstWords(l.text)) : []);
    const added: FrameLine[] = [];
    const add = (kind: string) => {
      if (kind !== 'think' && space <= 0) return;
      const pool = (OPEN[kind] ?? []).filter(
        (l) =>
          (last !== '' || !l.includes('{last}')) &&
          !(colon && /[：:]$/u.test(l)) &&
          !starts.has(firstWords(l)),
      );
      const raw = bank.take(rng, `open:${kind}`, pool, 1);
      if (!raw) return;
      let line = fill(raw, plan, dose, last);
      if (/[：:]$/u.test(line)) colon = true;
      if (kind === 'think' && plan.shape === 'think') {
        const more: string[] = rng.shuffle<string>(THINK_MORE).slice(0, rng.chance(0.5) ? 2 : 1);
        if (rng.chance(0.3)) more.push(THINK_EGG);
        line = [line, ...more.map((l) => fill(l, plan, dose))].join('\n');
      }
      if (kind !== 'think' && plan.sparkle && rng.chance(0.7)) {
        line = sparkleLine(line, takeEmoji(rng, bank, plan.styles), '');
      }
      if (kind !== 'think') space--;
      added.push({ kind, text: line });
    };
    for (const kind of kinds) add(kind);
    // A later spoonful whose kind had nothing left to give tries the others, until one fits.
    if (spoon) {
      for (const kind of rng.shuffle(OPEN_ORDER.filter((k) => !SHAPE_KINDS.includes(k)))) {
        if (added.length > 0) break;
        if (kind !== 'think') add(kind);
      }
    }
    if (added.length === 0) return [];
    doc.opens.push(...added);
    doc.head = compose(doc.opens);
    return [...doc.head];
  },
};
