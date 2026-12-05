import { insertedSentence } from '../../core/doc';
import { insertsRule } from '../../core/rules';
import { INSERTS } from '../data/styles';
import type { EnPlan } from '../plan';
import { fill } from './fill';
import { close, closeForTail } from './util';

/** A canned line as a sentence of its own: body, then its end mark and a space. */
export function lineSentence(line: string) {
  const m = /([.!?…]+)$/.exec(line);
  const mark = m?.[1] ?? '.';
  return insertedSentence(m ? line.slice(0, -mark.length) : line, `${mark} `);
}

/** Dash tails, asides, paragraph-end uplift and the odd AI confession, by style. */
export const inserts = insertsRule<EnPlan>({
  pools: INSERTS,
  cap(kind, dose) {
    if (kind === 'paraEnd') return 2;
    if (kind === 'selfie') return 1;
    return dose === 'full' ? 3 : 2;
  },
  fill: (line, ctx) => fill(line, ctx.plan, ctx.dose),
  tailOk: (s) => !/^\s*[?…]/.test(s.end) && !/[,;:—–-]\s*$/.test(s.body) && !s.body.endsWith('**'),
  close,
  closeForTail,
  make: lineSentence,
});
