import { insertedSentence } from '../../core/doc';
import { insertsRule } from '../../core/rules';
import { INSERTS } from '../data/styles';
import type { ZhPlan } from '../plan';
import { fill } from './fill';
import { close } from './util';

/** Dash tails, asides, paragraph-end uplift and the odd AI confession, by style. */
export const inserts = insertsRule<ZhPlan>({
  pools: INSERTS,
  cap(kind, dose) {
    if (kind === 'paraEnd') return 2;
    if (kind === 'selfie') return 1;
    return dose === 'full' ? 3 : 2;
  },
  fill: (line, ctx) => fill(line, ctx.plan, ctx.dose),
  tailOk: (s) => !/^[？?…]/.test(s.end) && !/(?:——|[，,、；;：:])$/.test(s.body),
  close,
  closeForTail: close,
  make: (line) =>
    insertedSentence(line.replace(/[。！？]$/u, ''), line.match(/[。！？]$/u)?.[0] ?? '。'),
});
