import { eligibleSentences } from '../../core/doc';
import { addEnds, EGG_KIND, room } from '../../core/frame';
import { SHAPE_KINDS } from '../../core/shape';
import { sparkleLine, takeEmoji } from '../../core/sparkle';
import type { FrameLine, Rule } from '../../core/types';
import { EGG, END, MOTTO, SHAPE } from '../data/styles';
import type { ZhPlan } from '../plan';

/**
 * The bottom of the answer: a disclaimer, a motto, a hug, a sign-off, a question or an offer.
 * A chatbot that likes emoji ends most of them with one. A later spoonful slots
 * its lines in among the earlier ones, in the usual order.
 */
export const ending: Rule<ZhPlan> = {
  id: 'ending',
  from: 'light',
  limit() {
    return 4;
  },
  apply(doc, { rng, plan, bank, dose, spoon }) {
    if (eligibleSentences(doc).length === 0) return [];
    // One more closing line per spoonful at most.
    let space = spoon ? Math.min(1, room(doc, dose).end) : room(doc, dose).end;
    const added: FrameLine[] = [];
    const add = (kind: string) => {
      if (space <= 0) return;
      let line: string | null = null;
      if (kind === 'motto') {
        for (const style of plan.styles) {
          line = bank.take(rng, 'end:motto', MOTTO[style] ?? [], 1);
          if (line) break;
        }
      } else {
        line = bank.take(rng, `end:${kind}`, END[kind] ?? [], 1);
      }
      if (!line) return;
      if (plan.sparkle && rng.chance(0.6)) {
        line = sparkleLine(line, takeEmoji(rng, bank, plan.styles), '');
      }
      added.push({ kind, text: line });
      space--;
    };
    for (const kind of plan.end) add(kind);
    // A later spoonful whose kinds had nothing left to give tries the others, until one fits.
    if (spoon && plan.end.length > 0) {
      for (const kind of rng.shuffle(SHAPE.endOrder.filter((k) => !SHAPE_KINDS.includes(k)))) {
        if (added.length > 0) break;
        add(kind);
      }
    }
    const egg = dose === 'full' && plan.end.length > 0 && rng.chance(0.05);
    if (egg && !doc.ends.some((l) => l.kind === EGG_KIND)) {
      added.push({ kind: EGG_KIND, text: EGG });
    }
    addEnds(doc, added, SHAPE.endOrder);
    return added.map((l) => l.text);
  },
};
