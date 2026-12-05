import { eligibleSentences } from '../../core/doc';
import { addEnds, EGG_KIND, room } from '../../core/frame';
import { SHAPE_KINDS } from '../../core/shape';
import { sparkleLine, takeEmoji } from '../../core/sparkle';
import type { FrameLine, Rule } from '../../core/types';
import { EGG, END, MOTTO, SHAPE } from '../data/styles';
import type { EnPlan } from '../plan';
import { fill } from './fill';
import { forDose } from './util';

/** "Overall" in "Overall, this version ...": a short lead before a comma or colon, if any. */
function leadOf(line: string): string {
  const m = /^([A-Za-z;]+(?: [a-z]+){0,2})[,:]/.exec(line);
  return m?.[1]?.toLowerCase() ?? '';
}

/**
 * The bottom of the answer: a note on the edit, a disclaimer, a motto, a hug,
 * a sign-off, a question or an offer. Two lines never open with the same
 * "Overall," or "In summary,". A chatbot that likes emoji ends most of them with
 * one. A later spoonful slots its lines in among the earlier ones, in the usual order.
 */
export const ending: Rule<EnPlan> = {
  id: 'ending',
  from: 'light',
  limit() {
    return 4;
  },
  apply(doc, { rng, plan, bank, dose, spoon }) {
    if (eligibleSentences(doc).length === 0) return [];
    const leads = new Set(
      [...doc.foot, ...doc.ends.map((l) => l.text)]
        .map((b) => leadOf(b.split('\n').pop() ?? ''))
        .filter((l) => l !== ''),
    );
    const fresh = (pool: readonly string[]) =>
      forDose(pool, dose).filter((l) => !leads.has(leadOf(l)));
    // One more closing line per spoonful at most.
    let space = spoon ? Math.min(1, room(doc, dose).end) : room(doc, dose).end;
    const added: FrameLine[] = [];
    const add = (kind: string) => {
      if (space <= 0) return;
      let line: string | null = null;
      if (kind === 'motto') {
        for (const style of plan.styles) {
          line = bank.take(rng, 'end:motto', fresh(MOTTO[style] ?? []), 1);
          if (line) break;
        }
      } else {
        line = bank.take(rng, `end:${kind}`, fresh(END[kind] ?? []), 1);
      }
      if (!line) return;
      const lead = leadOf(line);
      if (lead) leads.add(lead);
      let text = fill(line, plan, dose);
      if (plan.sparkle && rng.chance(0.6))
        text = sparkleLine(text, takeEmoji(rng, bank, plan.styles), ' ');
      added.push({ kind, text });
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
