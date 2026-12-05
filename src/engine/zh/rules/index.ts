import { emphasisRule } from '../../core/rules';
import type { Rule } from '../../core/types';
import { SUMMARY_LEADS } from '../data/styles';
import type { ZhPlan } from '../plan';
import { connectors } from './connectors';
import { emojiList } from './emojiList';
import { ending } from './ending';
import { headings } from './headings';
import { inserts } from './inserts';
import { layout } from './layout';
import { notBut } from './notBut';
import { opening } from './opening';
import { particles } from './particles';
import { pieces } from './pieces';
import { hedge, scene } from './scene';
import { summary } from './summary';
import { degree, emotion, slang, vocab } from './swap';
import { tidy } from './tidy';
import { triad } from './triad';

/** Bold for 总而言之， or 温馨提示： at the start of a closing line. */
const emphasis = emphasisRule<ZhPlan>(
  new RegExp(
    `^((?:${[...SUMMARY_LEADS.recap, ...SUMMARY_LEADS.oneLine].map((l) => l.slice(0, -1)).join('|')})[，：]|[^，：。！？、\\s*]{2,6}：)`,
    'u',
  ),
);

/**
 * Run order matters: typography and word swaps first, then leads, then things
 * dropped into the text, then layout, then the blocks around it and the set
 * pieces of the shape.
 */
export const RULES: readonly Rule<ZhPlan>[] = [
  tidy,
  particles,
  slang,
  emotion,
  vocab,
  degree,
  scene,
  hedge,
  connectors,
  notBut,
  inserts,
  triad,
  headings,
  emojiList,
  layout,
  opening,
  summary,
  ending,
  pieces,
  emphasis,
];
