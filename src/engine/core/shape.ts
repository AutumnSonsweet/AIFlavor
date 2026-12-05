import { type Rng, ruleRng } from './rng';
import type { Dose, Plan, PlanInput } from './types';

export type Weights = Readonly<Record<string, number>>;

/**
 * One kind of chatbot answer: which openings, endings, connectors and inserts
 * it reaches for. Pools of actual lines live with each language, keyed by the
 * kinds named here.
 */
export interface StyleDef {
  id: string;
  /** How often this style is drawn, relative to the others. */
  weight: number;
  /** Chance of an opening block at the medium dose. The full dose adds a little. */
  openChance: number;
  /** Opening kinds and their weights. */
  open: Weights;
  /** Ending kinds and their weights. */
  end: Weights;
  /** Summary kinds: none, recap, oneLine, section. */
  summary: Weights;
  /** Connector families, most typical first. */
  families: readonly string[];
  /** Mid-text insert kinds: tail, mid, paraEnd, selfie. */
  inserts: Weights;
  /** Chances at the full dose. */
  structure: number;
  emoji: number;
  rewrite: number;
  triad: number;
  /** Chance of a scene-setting lead on the first sentence, medium dose and up. */
  scene: number;
  /** Chance of emoji on the added lines. A pinch has half of it. */
  sparkle: number;
}

/**
 * Skeletons an answer can take, beyond its style: the usual opener, text and
 * summary; the text with one line under it; the conclusion first; a list; a
 * social post; one sentence a paragraph; two versions; a table nobody asked
 * for; thinking aloud first; numbered sections.
 */
export const SHAPES = [
  'classic',
  'plain',
  'tldr',
  'list',
  'social',
  'lines',
  'versions',
  'table',
  'think',
  'sections',
] as const;

export type Shape = (typeof SHAPES)[number];

/**
 * Opening and closing kinds that only come with a shape: "以下是几个要点：" over a
 * list, "你更喜欢哪一版？" under two versions. A later spoonful never draws them.
 */
export const SHAPE_KINDS: readonly string[] = ['intro', 'versions', 'ask', 'pick', 'export'];

/** As written, as one list, or one sentence per paragraph. */
export type Layout = 'flow' | 'list' | 'lines';

/** Fewest and most sentences a shape works with. The others take any text. */
const NEEDS: Partial<Record<Shape, readonly [number, number]>> = {
  tldr: [2, Number.POSITIVE_INFINITY],
  list: [3, 30],
  social: [2, 30],
  lines: [3, 30],
  versions: [2, 8],
  sections: [4, Number.POSITIVE_INFINITY],
};

/** What a shape turns into when the text does not suit it, in order of preference. */
const FALLBACK: Readonly<Record<Shape, readonly Shape[]>> = {
  classic: [],
  plain: ['classic'],
  tldr: ['plain', 'classic'],
  list: ['tldr', 'plain', 'classic'],
  social: ['plain', 'table', 'classic'],
  lines: ['social', 'plain', 'classic'],
  versions: ['tldr', 'plain', 'classic'],
  table: ['classic'],
  think: ['classic'],
  sections: ['classic', 'table'],
};

function shapeOrder(block: number): Shape[] {
  return ruleRng(block >>> 0, 'shapes').shuffle(SHAPES);
}

/**
 * The shape for a seed. Seeds run in blocks as long as the list of shapes,
 * each block in its own order, and a block never starts on the shape the one
 * before it ended on. Another scoop of the same text is the next seed, so it
 * never comes out in the same shape as the last one.
 */
export function shapeAt(seed: number): Shape {
  const n = SHAPES.length;
  const block = Math.floor(seed / n);
  const order = shapeOrder(block);
  const [a, b] = order;
  if (a !== undefined && b !== undefined && a === shapeOrder(block - 1)[n - 1]) {
    order[0] = b;
    order[1] = a;
  }
  return order[seed % n] ?? 'classic';
}

interface Fit {
  eligible: number;
  text: string;
  config: ShapeConfig;
}

function fits(shape: Shape, { eligible, text, config }: Fit): boolean {
  const [lo, hi] = NEEDS[shape] ?? [0, Number.POSITIVE_INFINITY];
  return eligible >= lo && eligible <= hi && !config.unfit?.(shape, text);
}

/** The shape itself if the text suits it, else the first stand-in that does and is not `avoid`. */
function settle(shape: Shape, fit: Fit, avoid?: Shape): Shape {
  if (fits(shape, fit)) return shape;
  const options = FALLBACK[shape].filter((s) => fits(s, fit));
  return options.find((s) => s !== avoid) ?? options[0] ?? 'classic';
}

/**
 * The shape one scoop of this text takes. A stand-in for a shape the text does
 * not suit steers clear of the scoop before's, so two retries in a row still differ.
 */
function shapeFor(seed: number, fit: Fit, depth = 3): Shape {
  const prev = depth > 0 ? shapeFor((seed - 1) >>> 0, fit, depth - 1) : undefined;
  return settle(shapeAt(seed), fit, prev);
}

export interface ShapePlan extends Plan {
  shape: Shape;
  styles: string[];
  /** Opening blocks, in order. Empty means the text starts right away. */
  open: string[];
  /** Ending blocks, in order. Empty means the text just stops. */
  end: string[];
  summary: string;
  /** After the text, or before it: the conclusion first. */
  summaryAt: 'top' | 'bottom';
  /** Connector families, primary first. */
  families: string[];
  /** Insert kinds and weights, already merged over the styles. */
  inserts: Record<string, number>;
  structure: boolean;
  emoji: boolean;
  rewrite: boolean;
  triad: boolean;
  scene: boolean;
  layout: Layout;
  /** Emoji on the added lines. */
  sparkle: boolean;
  /** Set pieces the shape brings: a title, hashtags, a second version, a table. */
  pieces: string[];
}

export interface ShapeConfig {
  /** Order in which ending blocks are written when there are several. */
  endOrder: readonly string[];
  /** Kinds that only show up at the full dose. */
  fullOnly: readonly string[];
  /** Nudges to style weights from what the text is about. */
  bias?(text: string): Weights;
  /** Shapes that do not suit this text, on top of the length checks. */
  unfit?(shape: Shape, text: string): boolean;
}

/** Weighted draw. Keys with zero or negative weight, or in `skip`, never come up. */
export function pickWeighted(rng: Rng, weights: Weights, skip: readonly string[] = []): string {
  const keys = Object.keys(weights).filter((k) => (weights[k] ?? 0) > 0 && !skip.includes(k));
  const total = keys.reduce((sum, k) => sum + (weights[k] ?? 0), 0);
  if (keys.length === 0 || total <= 0) return '';
  let r = rng.next() * total;
  for (const k of keys) {
    r -= weights[k] ?? 0;
    if (r < 0) return k;
  }
  return keys[keys.length - 1] ?? '';
}

/** Primary weights plus a share of the secondary's. */
function merge(a: Weights, b: Weights | undefined, share = 0.6): Record<string, number> {
  const out: Record<string, number> = { ...a };
  if (!b) return out;
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v * share;
  return out;
}

function without(weights: Weights, keys: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(weights)) if (!keys.includes(k)) out[k] = v;
  return out;
}

/**
 * Two styles drawn from the seed alone, so changing the dose keeps the same
 * character and only turns its volume up or down.
 */
export function drawStyles(seed: number, defs: readonly StyleDef[], bias: Weights = {}): string[] {
  const rng = ruleRng(seed, 'styles');
  const weights: Record<string, number> = {};
  for (const d of defs) weights[d.id] = d.weight * (bias[d.id] ?? 1);
  const first = pickWeighted(rng, weights);
  const second = pickWeighted(rng, weights, [first]);
  return [first, second].filter((s) => s !== '');
}

/** How many of the drawn styles a dose uses. */
function styleCount(seed: number, dose: Dose): number {
  if (dose === 'light') return 1;
  const r = ruleRng(seed, 'mix').next();
  return dose === 'medium' ? (r < 0.4 ? 2 : 1) : r < 0.85 ? 2 : 1;
}

function chance(rng: Rng, p: number): boolean {
  return rng.next() < p;
}

function only(weights: Weights, keys: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of keys) if ((weights[k] ?? 0) > 0) out[k] = weights[k] ?? 0;
  return out;
}

/** Shapes whose text keeps an opening line on top. The others start their own way. */
const OPENS = new Set<Shape>(['classic', 'table', 'think', 'sections']);

/** Canned blocks a shape adds on its own, for the count a full pack must reach. */
const PIECE_BLOCKS: Readonly<Record<string, number>> = { title: 1, tags: 1, table: 1 };

/**
 * Turn the drawn plan into the shape: which lines go on top and at the bottom,
 * where the summary goes, and how the text is laid out.
 */
function reshape(plan: ShapePlan, rng: Rng, full: boolean, endW: Weights): void {
  const ends = (n: number) => {
    plan.end = plan.end.slice(0, n);
  };
  switch (plan.shape) {
    case 'plain': {
      plan.open = [];
      plan.summary = 'none';
      if (!full) plan.end = [pickWeighted(rng, only(endW, ['question', 'offer'])) || 'offer'];
      break;
    }
    case 'tldr': {
      plan.open = chance(rng, 0.4) ? ['ack'] : [];
      plan.summary = chance(rng, 0.7) ? 'oneLine' : 'recap';
      plan.summaryAt = 'top';
      ends(full ? 3 : 1);
      break;
    }
    case 'list': {
      plan.open = ['intro'];
      plan.summary = chance(rng, 0.4) ? 'recap' : 'none';
      plan.layout = 'list';
      plan.end = full ? [...plan.end.filter((k) => k !== 'offer').slice(0, 1), 'offer'] : ['offer'];
      break;
    }
    case 'social': {
      plan.open = [];
      plan.summary = 'none';
      plan.layout = 'lines';
      plan.pieces = ['title', 'tags'];
      plan.end = full ? ['motto', 'ask'] : ['ask'];
      break;
    }
    case 'lines': {
      plan.open = chance(rng, 0.5) ? ['ack'] : [];
      plan.summary = 'none';
      plan.layout = 'lines';
      plan.end = full
        ? ['motto', pickWeighted(rng, only(endW, ['question', 'support'])) || 'question']
        : ['motto'];
      break;
    }
    case 'versions': {
      plan.open = ['versions'];
      plan.summary = 'none';
      plan.pieces = ['versions'];
      plan.end = full ? ['closer', 'pick'] : ['pick'];
      break;
    }
    case 'table': {
      plan.summary = 'none';
      plan.pieces = ['table'];
      plan.end = [...plan.end.filter((k) => k !== 'offer').slice(0, full ? 2 : 1), 'export'];
      break;
    }
    case 'think': {
      plan.open = [
        'think',
        ...plan.open.filter((k) => k !== 'think').slice(0, chance(rng, 0.5) ? 1 : 0),
      ];
      break;
    }
    case 'sections': {
      plan.structure = true;
      plan.summary = 'section';
      if (!plan.end.includes('closer')) plan.end = [...plan.end.slice(0, full ? 2 : 1), 'closer'];
      break;
    }
    default:
      break;
  }
}

/** Decide the styles and the overall shape of one output. */
export function makePlan(
  input: PlanInput,
  defs: readonly StyleDef[],
  config: ShapeConfig,
): ShapePlan {
  const { seed, dose } = input;
  const drawn =
    input.forced.length > 0
      ? input.forced.slice(0, 2)
      : drawStyles(seed, defs, config.bias?.(input.text)).slice(0, styleCount(seed, dose));
  const styles = drawn.filter((id) => defs.some((d) => d.id === id));
  const primary = defs.find((d) => d.id === styles[0]) ?? defs[0];
  const secondary = defs.find((d) => d.id === styles[1]);
  if (!primary) throw new Error('no styles');
  if (styles.length === 0) styles.push(primary.id);

  const rng = ruleRng(seed, `plan:${dose}`);
  const full = dose === 'full';
  // A later spoonful reaches for kinds of line the text does not have yet.
  const skip = [...(full ? [] : config.fullOnly), ...(input.taken ?? [])];
  const openW = without(merge(primary.open, secondary?.open), skip);
  const endW = without(merge(primary.end, secondary?.end), skip);
  const sumW = merge(primary.summary, secondary?.summary);
  const inserts = merge(primary.inserts, secondary?.inserts);
  const families = [...new Set([...primary.families, ...(secondary?.families ?? [])])];
  // The primary family is drawn among the primary style's own families.
  const lead = primary.families[Math.floor(rng.next() * primary.families.length)];
  if (lead) {
    families.splice(families.indexOf(lead), 1);
    families.unshift(lead);
  }

  const plan: ShapePlan = {
    shape: 'classic',
    styles,
    open: [],
    end: [],
    summary: 'none',
    summaryAt: 'bottom',
    families,
    inserts,
    structure: false,
    emoji: false,
    rewrite: false,
    triad: false,
    scene: false,
    layout: 'flow',
    sparkle: false,
    pieces: [],
  };
  const sparkle = Math.max(primary.sparkle, (secondary?.sparkle ?? 0) * 0.6);

  const pickEnds = (n: number) => {
    for (let i = 0; i < n; i++) {
      const k = pickWeighted(rng, endW, plan.end);
      if (k) plan.end.push(k);
    }
  };

  if (dose === 'light') {
    // A pinch: one canned line, either at the top or at the bottom. Another pinch
    // puts its line wherever there is still room.
    const room = (input.spoon && input.room) || { open: 1, end: 1 };
    if (room.open > 0 && (room.end <= 0 || chance(rng, 0.5))) {
      const k = pickWeighted(rng, openW);
      if (k) plan.open.push(k);
    }
    if (plan.open.length === 0 && room.end > 0) pickEnds(1);
    plan.sparkle = !input.stir && chance(rng, sparkle / 2);
  } else {
    // Another spoonful, or a stir, keeps to the classic frame: the shape was the first scoop's.
    if (!input.spoon && !input.stir) {
      const fit = { eligible: input.eligible, text: input.text, config };
      const asked = SHAPES.find((s) => s === input.shape);
      plan.shape = asked ? settle(asked, fit) : shapeFor(seed, fit);
    }
    const hasOpen = chance(
      rng,
      full ? Math.min(0.95, primary.openChance + 0.15) : primary.openChance,
    );
    if (hasOpen) {
      const k = pickWeighted(rng, openW);
      if (k) plan.open.push(k);
      if (full && chance(rng, 0.35)) {
        const k2 = pickWeighted(rng, openW, plan.open);
        if (k2) plan.open.push(k2);
      }
    }
    if (full) {
      if (chance(rng, 0.15) && config.fullOnly.includes('think')) plan.open.unshift('think');
      if (!plan.open.includes('restate') && chance(rng, 0.5)) plan.open.push('restate');
    }
    let ends: number;
    if (full) ends = chance(rng, 0.5) ? 3 : 2;
    else if (plan.open.length === 0) ends = 2;
    else {
      const r = rng.next();
      ends = r < 0.35 ? 1 : 2;
    }
    pickEnds(ends);
    plan.summary = pickWeighted(rng, full ? sumW : without(sumW, ['section'])) || 'none';
    plan.scene = chance(rng, Math.max(primary.scene, (secondary?.scene ?? 0) * 0.6));
    reshape(plan, rng, full, endW);
    plan.sparkle = !input.stir && (plan.shape === 'social' || chance(rng, sparkle));
    if (full) {
      // A list, short lines or two versions keep their own layout: no headings, no emoji lists.
      const flat = plan.layout !== 'flow' || plan.pieces.includes('versions');
      const odds = (k: 'structure' | 'emoji' | 'rewrite' | 'triad') =>
        Math.max(primary[k], (secondary?.[k] ?? 0) * 0.7);
      plan.structure = plan.structure || (!flat && chance(rng, odds('structure')));
      plan.emoji = !flat && chance(rng, odds('emoji'));
      plan.rewrite = chance(rng, odds('rewrite'));
      plan.triad = chance(rng, odds('triad'));
      // A full pack always has at least one of the big set pieces.
      if (!plan.structure && !plan.rewrite && !plan.triad) {
        const k = pickWeighted(rng, {
          structure: flat ? 0 : primary.structure,
          rewrite: primary.rewrite,
          triad: primary.triad,
        });
        if (k === 'structure') plan.structure = true;
        else if (k === 'rewrite') plan.rewrite = true;
        else plan.triad = true;
      }
      // And enough whole canned sentences around the text: that is what detectors notice.
      const blocks = () =>
        plan.open.length +
        plan.end.length +
        (plan.summary === 'none' ? 0 : 1) +
        plan.pieces.reduce((n, k) => n + (PIECE_BLOCKS[k] ?? 0), 0);
      if (blocks() < 4 && OPENS.has(plan.shape) && !plan.open.includes('restate')) {
        plan.open.push('restate');
      }
      for (const k of ['disclaimer', 'closer', 'offer', 'question']) {
        if (blocks() >= 4) break;
        if (!plan.end.includes(k)) plan.end.push(k);
      }
    }
  }
  const order = config.endOrder;
  plan.end.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (input.stir) {
    // Stirring adds no canned lines: only emphasis, dash tails, word swaps, leads and layout.
    const tail = plan.inserts.tail;
    Object.assign(plan, { open: [], end: [], summary: 'none', inserts: tail ? { tail } : {} });
    plan.scene = plan.triad = plan.rewrite = false;
  }
  return plan;
}
