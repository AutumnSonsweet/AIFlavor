import { emphasisRule } from '../../core/rules';
import type { Rule } from '../../core/types';
import type { EnPlan } from '../plan';
import { bold } from './bold';
import { connectors } from './connectors';
import { emojiList } from './emojiList';
import { ending } from './ending';
import { formal } from './formal';
import { greeting } from './greeting';
import { headings } from './headings';
import { inserts } from './inserts';
import { layout } from './layout';
import { notBut } from './notBut';
import { opening } from './opening';
import { pieces } from './pieces';
import { hedge, scene } from './scene';
import { summary } from './summary';
import { tidy } from './tidy';
import { triad } from './triad';
import { vocab } from './vocab';

/** Bold for "In summary," or "Please note:" at the start of a closing line. */
const emphasis = emphasisRule<EnPlan>(/^([A-Z][A-Za-z;]*(?: [a-z]+)?[,:])\s/);

/**
 * Run order matters: tidying and word swaps first, then leads, then things
 * dropped into the text, then layout, then the blocks around it and the set
 * pieces of the shape. The formal
 * register goes last so it reaches the added lines too.
 */
export const RULES: readonly Rule<EnPlan>[] = [
  tidy,
  vocab,
  greeting,
  scene,
  hedge,
  connectors,
  notBut,
  inserts,
  triad,
  headings,
  emojiList,
  bold,
  layout,
  opening,
  summary,
  ending,
  pieces,
  emphasis,
  formal,
];
