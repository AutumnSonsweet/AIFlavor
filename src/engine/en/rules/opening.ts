import { eligibleSentences } from '../../core/doc';
import { firstWords, openOrder, room } from '../../core/frame';
import { SHAPE_KINDS } from '../../core/shape';
import { sparkleLine, takeEmoji } from '../../core/sparkle';
import type { FrameLine, Rule } from '../../core/types';
import { OPEN, OPEN_ORDER, THINK_EGG, THINK_MORE } from '../data/styles';
import type { EnPlan } from '../plan';
import { fill } from './fill';
import { forDose, gist, restate } from './util';

/** Thinking aloud on its own, then every other opening line glued into one, the colon last. */
function compose(opens: readonly FrameLine[]): string[] {
  const think = opens.filter((l) => l.kind === 'think').map((l) => l.text);
  const glued = openOrder(
    opens.filter((l) => l.kind !== 'think'),
    OPEN_ORDER,
  ).map((l) => l.text);
  return [...think, glued.join(' ')].filter((b) => b !== '');
}

/**
 * The top of the answer, as the plan asks: thinking aloud in a quote block,
 * then praise, a plan, a hug or a confession, and the request said back, on one line.
 * An answer shaped as thinking aloud thinks for a few lines. A chatbot that likes
 * emoji ends its lines with one. A later spoonful adds to that line instead of
 * starting another one.
 */
export const opening: Rule<EnPlan> = {
  id: 'opening',
  from: 'light',
  limit() {
    return 4;
  },
  apply(doc, { rng, plan, bank, dose, spoon }) {
    const sentences = eligibleSentences(doc);
    if (sentences.length === 0 || plan.open.length === 0) return [];
    // In a pinch, an email may get its "I hope this email finds you well" instead.
    if (dose === 'light' && plan.greet) return [];
    // Only ever used after a colon, so it keeps its capital.
    const last = restate(gist(sentences, 'last')?.orig ?? '', false);
    const kinds = [...plan.open].sort((a, b) => OPEN_ORDER.indexOf(a) - OPEN_ORDER.indexOf(b));
    // One more opening line per spoonful at most.
    let space = spoon ? Math.min(1, room(doc, dose).open) : room(doc, dose).open;
    // Only one line may hand over the text with a colon.
    let colon = doc.opens.some((l) => l.text.endsWith(':'));
    // Another spoonful never opens the same way as a line already there: no second 好的.
    const starts = new Set(spoon ? doc.opens.map((l) => firstWords(l.text)) : []);
    const added: FrameLine[] = [];
    const add = (kind: string) => {
      if (kind !== 'think' && space <= 0) return;
      const pool = forDose(OPEN[kind] ?? [], dose).filter(
        (l) =>
          (last !== '' || !l.includes('{last}')) &&
          (plan.asks || !/question/i.test(l)) &&
          !(colon && l.endsWith(':')) &&
          !starts.has(firstWords(l)),
      );
      const raw = bank.take(rng, `open:${kind}`, pool, 1);
      if (!raw) return;
      let line = fill(raw, plan, dose, last);
      if (line.endsWith(':')) colon = true;
      if (kind === 'think' && plan.shape === 'think') {
        const more: string[] = rng.shuffle<string>(THINK_MORE).slice(0, rng.chance(0.5) ? 2 : 1);
        if (rng.chance(0.3)) more.push(THINK_EGG);
        line = [line, ...more.map((l) => fill(l, plan, dose))].join('\n');
      }
      if (kind !== 'think' && plan.sparkle && rng.chance(0.7)) {
        line = sparkleLine(line, takeEmoji(rng, bank, plan.styles), ' ');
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
