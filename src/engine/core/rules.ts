import { eligibleSentences, insertedSentence, isEligible, makeParagraph, renderDoc } from './doc';
import { EGG_KIND } from './frame';
import type { Rng } from './rng';
import { pickWeighted, type ShapePlan } from './shape';
import { SOCIAL_EMOJI, takeEmoji } from './sparkle';
import type { Doc, Dose, Paragraph, Rule, RuleContext, Sentence } from './types';
import { clamp, pickInOrder } from './util';

/** A set of sentence openers that belong together. */
export interface Family {
  /** Ordered families hand out their items in document order ("首先, 其次"). */
  ordered: boolean;
  items: readonly string[];
  /** For ordered families: goes on the last pick when there are three or more. */
  last?: string;
}

/** Sparse connectors: roughly one sentence in four at the medium dose. */
export function connectorLimit(dose: Dose, n: number): number {
  if (dose === 'light') return n >= 6 ? 2 : 1;
  if (dose === 'medium') return clamp(n / 4, 1, 60);
  return clamp(n / 2.5, 2, 100);
}

/** Most sentences with a lead in front, as a share of the text, however many spoonfuls. */
const LEAD_SHARE: Readonly<Record<Dose, number>> = { light: 0.4, medium: 0.5, full: 0.7 };

/**
 * Sentence openers from the plan's families. An ordered family starts on one of
 * the first two open sentences; the rest come from an unordered family, never
 * the same opener twice.
 */
export function connectorsRule<P extends ShapePlan>(opts: {
  families: Readonly<Record<string, Family>>;
  /** Sentences that already open with a connective. */
  skip: RegExp;
  /** Fallback unordered family when the plan has none. */
  fallback: string;
  /** Called after a lead is attached, e.g. to lowercase the first word. */
  attach?(s: Sentence): void;
}): Rule<P> {
  return {
    id: 'connectors',
    from: 'light',
    limit: connectorLimit,
    apply(doc, { rng, limit, plan, bank, dose, spoon = 0 }) {
      const all = eligibleSentences(doc);
      // Questions are left alone: "Needless to say, can I…?" reads like a glitch.
      let open = all.filter(
        (s) => s.lead === '' && !opts.skip.test(s.body) && !/[?？]/.test(s.end),
      );
      let k = Math.min(limit, open.length);
      if (spoon > 0) {
        // Another spoonful starts after the first lead, so nothing lands in front of a
        // 首先, and it stops at the dose's share of the sentences.
        const first = all.findIndex((s) => s.lead !== '');
        open = open.filter((s) => all.indexOf(s) > first);
        const led = all.filter((s) => s.lead !== '').length;
        k = Math.min(limit, open.length, Math.ceil(all.length * LEAD_SHARE[dose]) - led);
      }
      if (open.length === 0 || k <= 0) return [];
      const fams = plan.families.map((id) => opts.families[id]).filter((f) => f !== undefined);
      const loose =
        plan.families.find((id) => opts.families[id]?.ordered === false) ?? opts.fallback;
      const pool = opts.families[loose]?.items ?? [];
      let primary = fams[0];
      // A lone 首先 or 一方面 reads like a typo, so one connector comes from a loose family.
      // So does a second 首先 from another spoonful.
      if (primary?.ordered && (k < 2 || spoon > 0)) primary = opts.families[loose];
      let picked: Sentence[];
      const ordered = primary?.ordered ? primary : undefined;
      if (ordered) {
        const firstIdx = rng.int(Math.min(2, open.length));
        const first = open[firstIdx];
        if (!first) return [];
        const rest = open.slice(firstIdx + 1);
        const tail = ordered.last && k >= 3 ? rest[rest.length - 1] : undefined;
        const middle = tail ? rest.slice(0, -1) : rest;
        picked = [first, ...pickInOrder(middle, k - (tail ? 2 : 1), rng.shuffle)];
        if (tail) picked.push(tail);
      } else {
        picked = pickInOrder(open, k, rng.shuffle);
      }
      const samples: string[] = [];
      picked.forEach((s, i) => {
        let lead: string | null = null;
        if (ordered) {
          if (ordered.last && i === picked.length - 1 && picked.length >= 3) lead = ordered.last;
          else lead = ordered.items[i] ?? null;
          if (lead !== null) bank.use('lead', lead);
        }
        if (lead === null) {
          const items = ordered || !primary ? pool : primary.items;
          lead = bank.take(rng, 'lead', items, Number.POSITIVE_INFINITY);
        }
        if (lead === null) return;
        s.lead = lead;
        opts.attach?.(s);
        samples.push(lead);
      });
      return samples;
    },
  };
}

/** Pools of lines for mid-text inserts: kind, then style, then lines. */
export type InsertPools = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;

export interface InsertOptions<P extends ShapePlan> {
  pools: InsertPools;
  /** Most lines per kind and style. paraEnd and selfie are also capped across styles. */
  cap(kind: string, dose: Dose): number;
  /** Fill template slots in a line. */
  fill(line: string, ctx: RuleContext<P>): string;
  /** May this sentence take a tail? */
  tailOk(s: Sentence): boolean;
  /** Make sure a sentence ends properly before something goes after it. */
  close(s: Sentence): void;
  /** Same, before a tail goes in front of its end. */
  closeForTail(s: Sentence): void;
  /** A new sentence holding the line. */
  make(line: string): Sentence;
}

/** Kinds that only a full pack uses, and how many of each it may use in total. */
const TOTAL_CAP: Readonly<Record<string, number>> = { paraEnd: 2, selfie: 1 };

export function insertBudget(dose: Dose, n: number): number {
  if (dose === 'light') return 0;
  if (dose === 'medium') return clamp(n / 4, 1, 40);
  return clamp(n / 2.5, 2, 60);
}

interface Spot {
  p: Paragraph;
  i: number;
}

/**
 * Canned asides from the plan's styles, spread through the text: dash tails,
 * sentences dropped in after another one, uplifting last lines for paragraphs,
 * and the odd reminder that an AI wrote this.
 */
export function insertsRule<P extends ShapePlan>(opts: InsertOptions<P>): Rule<P> {
  return {
    id: 'inserts',
    from: 'medium',
    limit: insertBudget,
    apply(doc, ctx) {
      const { rng, limit, plan, bank, dose, spoon } = ctx;
      const full = dose === 'full';
      const blocked = new Set<string>();
      const totals: Record<string, number> = {};
      // Another spoonful counts what the earlier ones put in.
      if (spoon) for (const kind of Object.keys(TOTAL_CAP)) totals[kind] = bank.total(kind);
      const samples: string[] = [];
      const usedParas = new Set<Paragraph>();
      for (let attempt = 0; samples.length < limit && attempt < limit * 4; attempt++) {
        const weights: Record<string, number> = {};
        for (const [kind, w] of Object.entries(plan.inserts)) {
          if (!full && (kind === 'paraEnd' || kind === 'selfie')) continue;
          if ((totals[kind] ?? 0) >= (TOTAL_CAP[kind] ?? Number.POSITIVE_INFINITY)) continue;
          if (plan.styles.every((st) => blocked.has(`${kind}:${st}`))) continue;
          weights[kind] = w;
        }
        // Every full pack may own up to being an AI, whatever its style. Later spoonfuls
        // only do if their style would anyway.
        if (full && !spoon && (totals.selfie ?? 0) < 1 && !blocked.has('selfie:*')) {
          weights.selfie = (weights.selfie ?? 0) + 0.5;
        }
        const kind = pickWeighted(rng, weights);
        if (!kind) break;
        const styles =
          kind === 'selfie' ? ['*'] : plan.styles.filter((st) => !blocked.has(`${kind}:${st}`));
        const style = styles.length > 1 && rng.chance(0.4) ? (styles[1] ?? '') : (styles[0] ?? '');
        const pool = opts.pools[kind]?.[style] ?? [];
        const raw = bank.take(rng, `${kind}:${style}`, pool, opts.cap(kind, dose));
        if (raw === null) {
          blocked.add(`${kind}:${style}`);
          continue;
        }
        const line = opts.fill(raw, ctx);
        const placed = place(doc, kind, line, rng, usedParas, opts);
        if (!placed) {
          blocked.add(`${kind}:${style}`);
          continue;
        }
        totals[kind] = (totals[kind] ?? 0) + 1;
        samples.push(line);
      }
      return samples;
    },
  };
}

/** Sentences inserts may go after. A dash tail may also go on a list item. */
function spots(doc: Doc, lists = false): Spot[] {
  const out: Spot[] = [];
  for (const p of doc.paragraphs) {
    if (p.inert || (p.bullets && !lists)) continue;
    p.sentences.forEach((s, i) => {
      if (isEligible(s)) out.push({ p, i });
    });
  }
  return out;
}

function place<P extends ShapePlan>(
  doc: Doc,
  kind: string,
  line: string,
  rng: Rng,
  usedParas: Set<Paragraph>,
  opts: InsertOptions<P>,
): boolean {
  if (kind === 'tail') {
    const open = spots(doc, true).filter(({ p, i }) => {
      const s = p.sentences[i];
      return s !== undefined && s.tail === '' && opts.tailOk(s);
    });
    if (open.length === 0) return false;
    const { p, i } = rng.pick(open);
    const s = p.sentences[i];
    if (!s) return false;
    opts.closeForTail(s);
    s.tail = line;
    return true;
  }
  if (kind === 'paraEnd') {
    const paras = doc.paragraphs.filter(
      (p) =>
        !p.inert &&
        !p.bullets &&
        !usedParas.has(p) &&
        p.sentences.some(isEligible) &&
        p.sentences[p.sentences.length - 1]?.inserted === false,
    );
    if (paras.length === 0) return false;
    const p = rng.pick(paras);
    const last = p.sentences[p.sentences.length - 1];
    if (!last || last.inserted) return false;
    opts.close(last);
    p.sentences.push(opts.make(line));
    usedParas.add(p);
    return true;
  }
  // mid and selfie: after a sentence that is not already followed by an insert.
  const open = spots(doc).filter(({ p, i }) => {
    const next = p.sentences[i + 1];
    return next === undefined || !next.inserted;
  });
  if (open.length === 0) return false;
  const { p, i } = rng.pick(open);
  const prev = p.sentences[i];
  if (!prev) return false;
  opts.close(prev);
  p.sentences.splice(i + 1, 0, opts.make(line));
  return true;
}

export interface HeadingTitles {
  first: readonly string[];
  middle: readonly string[];
  last: readonly string[];
}

/** Only kicks in when the text has at least this many sentences. */
export const MIN_SENTENCES = 4;

function groupCount(sentences: number): number {
  if (sentences >= 8) return 4;
  if (sentences >= 6) return 3;
  return 2;
}

/** Split one paragraph into `g` roughly equal runs of sentences. */
function splitParagraph(p: Paragraph, g: number): Paragraph[] {
  const n = p.sentences.length;
  const out: Paragraph[] = [];
  for (let i = 0; i < g; i++) {
    const part = p.sentences.slice(Math.round((i * n) / g), Math.round(((i + 1) * n) / g));
    if (part.length > 0) out.push(makeParagraph(part));
  }
  return out;
}

/**
 * Bold numbered section titles. A single long paragraph gets cut into sections
 * first.
 */
export function headingsRule<P extends ShapePlan>(titles: HeadingTitles): Rule<P> {
  return {
    id: 'headings',
    once: true,
    from: 'medium',
    limit() {
      return 4;
    },
    apply(doc, { rng, eligible, limit, plan, bank }) {
      if (!plan.structure || eligible < MIN_SENTENCES) return [];
      // A list stays a list, and two versions keep their names.
      if (doc.paragraphs.some((p) => p.bullets !== null || p.heading !== '')) return [];
      let live = doc.paragraphs.filter((p) => !p.inert);
      if (live.length === 1) {
        const only = live[0];
        if (!only) return [];
        const parts = splitParagraph(only, Math.min(limit, groupCount(eligible)));
        doc.paragraphs.splice(doc.paragraphs.indexOf(only), 1, ...parts);
        live = parts;
      }
      const g = Math.min(limit, live.length);
      if (g < 2) return [];
      const middles = rng.shuffle(titles.middle);
      const samples: string[] = [];
      for (let i = 0; i < g; i++) {
        const p = live[Math.round((i * live.length) / g)];
        if (!p) continue;
        let title: string;
        if (i === 0) title = rng.pick(titles.first);
        else if (i === g - 1) title = rng.pick(titles.last);
        else title = middles[(i - 1) % middles.length] ?? titles.middle[0] ?? '';
        // A chatbot that likes emoji puts one after each title.
        const mark = plan.sparkle ? ` ${takeEmoji(rng, bank, plan.styles)}` : '';
        p.heading = `**${i + 1}. ${title}**${mark}`;
        samples.push(p.heading);
      }
      return samples;
    },
  };
}

/** Turn a paragraph or two into a list with emoji for bullets. */
export function emojiListRule<P extends ShapePlan>(emoji: readonly string[]): Rule<P> {
  return {
    id: 'emojiList',
    once: true,
    from: 'full',
    limit(_dose, n) {
      return n >= 8 ? 2 : 1;
    },
    apply(doc, { rng, limit, plan }) {
      if (!plan.emoji) return [];
      const candidates = doc.paragraphs.filter(
        (p) => !p.inert && p.bullets === null && p.sentences.length >= 2,
      );
      const picked = pickInOrder(candidates, limit, rng.shuffle);
      const samples: string[] = [];
      for (const p of picked) {
        // Either one marker all the way down, or a different one per line.
        const bullets = rng.chance(0.5)
          ? [rng.pick(emoji)]
          : rng.shuffle(emoji).slice(0, Math.min(p.sentences.length, emoji.length));
        p.bullets = bullets;
        for (let i = 0; i < p.sentences.length; i++) {
          samples.push(bullets[i % bullets.length] ?? emoji[0] ?? '');
        }
      }
      return samples;
    },
  };
}

export interface LayoutOptions {
  /** Between a line and the emoji after it: '' in Chinese, ' ' in English. */
  gap: string;
  /**
   * Where a short lead-in ends, for "**王老师您好**，我是……": the index of the
   * comma after it, or -1 when the sentence has none short enough.
   */
  leadIn(body: string): number;
}

/** Most list items that get a bold lead-in. */
const MOST_BOLD_ITEMS = 5;

/** A placeholder for a protected region. Bold never wraps one. */
const HOLDER = /[\u{E000}-\u{F8FF}]/u;

/** Longest line, in characters, that counts as a salutation or a name rather than a sentence. */
const STUB_CHARS = 20;

/** "Hi Dana,", "Thanks," or "Sam" on a line of its own: part of the letter, not of its text. */
function isStub(p: Paragraph): boolean {
  const [only] = p.sentences;
  if (!only || p.sentences.length > 1) return false;
  return /^[,，:：]?$/u.test(only.end.trim()) && Array.from(only.body).length <= STUB_CHARS;
}

/** Runs of neighbouring paragraphs with real text in them, not yet set as lists. */
function liveRuns(doc: Doc): Paragraph[][] {
  const runs: Paragraph[][] = [];
  let run: Paragraph[] = [];
  for (const p of doc.paragraphs) {
    if (p.inert || p.bullets !== null || isStub(p)) {
      if (run.length > 0) runs.push(run);
      run = [];
    } else run.push(p);
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

function swap(doc: Doc, run: readonly Paragraph[], by: readonly Paragraph[]): void {
  const first = run[0];
  const head = by[0];
  if (!first || !head) return;
  if (first.heading && !head.heading) head.heading = first.heading;
  doc.paragraphs.splice(doc.paragraphs.indexOf(first), run.length, ...by);
}

/** An emoji in place of the full stop, or after the mark, at the end of a line. */
function decorate(s: Sentence, emoji: string, gap: string): void {
  const end = s.end.trimEnd();
  s.end = gap === '' && (end === '。' || end === '') ? emoji : `${end}${gap}${emoji}`;
}

/**
 * Lay the body out the way the shape asks: the whole text as one list, with
 * numbers, an emoji or dashes for bullets and now and then a bold lead-in; or
 * one sentence per paragraph, which a social post dots with emoji. Sentences a
 * rule dropped in stay with the one before them, and a salutation or a
 * signature stays on its own line.
 */
export function layoutRule<P extends ShapePlan>(opts: LayoutOptions): Rule<P> {
  return {
    id: 'layout',
    once: true,
    from: 'medium',
    limit() {
      return 1;
    },
    apply(doc, { rng, plan, bank }) {
      if (plan.layout === 'flow') return [];
      const runs = liveRuns(doc);
      const samples: string[] = [];
      if (plan.layout === 'list') {
        const r = rng.next();
        const emoji = takeEmoji(rng, bank, plan.styles);
        let bold = rng.chance(0.5) ? MOST_BOLD_ITEMS : 0;
        for (const run of runs) {
          const sentences = run.flatMap((p) => p.sentences);
          const list = makeParagraph(sentences);
          list.bullets =
            r < 0.5 ? sentences.map((_, i) => `${i + 1}.`) : r < 0.75 ? [emoji] : ['-'];
          for (const s of sentences) {
            if (bold <= 0) break;
            if (!isEligible(s) || s.lead !== '' || s.body.includes('**')) continue;
            const cut = opts.leadIn(s.body);
            const lead = s.body.slice(0, cut);
            if (cut <= 0 || HOLDER.test(lead)) continue;
            s.body = `**${lead}**${s.body.slice(cut)}`;
            bold--;
          }
          swap(doc, run, [list]);
          samples.push(list.bullets[0] ?? '');
        }
        return samples;
      }
      const social = plan.pieces.includes('title');
      for (const run of runs) {
        const lines: Paragraph[] = [];
        for (const s of run.flatMap((p) => p.sentences)) {
          const last = lines[lines.length - 1];
          if (s.inserted && last) last.sentences.push(s);
          else lines.push(makeParagraph([s]));
        }
        for (const line of lines) {
          const end = line.sentences[line.sentences.length - 1];
          if (social && end && rng.chance(0.6)) {
            decorate(end, takeEmoji(rng, bank, plan.styles, SOCIAL_EMOJI), opts.gap);
          }
        }
        swap(doc, run, lines);
        samples.push(...lines.map(() => '¶'));
      }
      return samples;
    },
  };
}

/** Insert one made-up sentence after a sentence somewhere past the first third. */
export function insertAfter(
  doc: Doc,
  rng: Rng,
  make: () => Sentence,
  close: (s: Sentence) => void,
): Sentence | null {
  const list: Spot[] = spots(doc);
  if (list.length === 0) return null;
  const lo = Math.floor(list.length / 3);
  const pool = list.slice(lo).filter(({ p, i }) => !p.sentences[i + 1]?.inserted);
  if (pool.length === 0) return null;
  const { p, i } = rng.pick(pool);
  const prev = p.sentences[i];
  if (!prev) return null;
  close(prev);
  const s = make();
  p.sentences.splice(i + 1, 0, s);
  return s;
}

/** Most bold stretches in one text. A chatbot stops somewhere, and so do detectors. */
const MOST_BOLD = 8;
const BOLD_RE = /\*\*[^*\n]+\*\*/g;

/**
 * Bold on the lead-ins, "**Furthermore,**", "**In summary,**", "**此外，**": a few
 * per spoonful after the first seasoning, eight at most in one text. `lineLead`
 * finds the lead-in at the start of a closing line; its first group is the part to bold.
 */
export function emphasisRule<P extends ShapePlan>(lineLead: RegExp): Rule<P> {
  const wrap = (text: string): string | null => {
    const lines = text.split('\n');
    const last = lines.pop() ?? '';
    const lead = lineLead.exec(last)?.[1];
    if (!lead || last.startsWith('**')) return null;
    return [...lines, `**${lead}**${last.slice(lead.length)}`].join('\n');
  };
  return {
    id: 'emphasis',
    from: 'medium',
    limit(dose) {
      return dose === 'full' ? 3 : 2;
    },
    apply(doc, { rng, limit, spoon }) {
      if (!spoon) return [];
      const room = Math.min(limit, MOST_BOLD - (renderDoc(doc).match(BOLD_RE)?.length ?? 0));
      if (room <= 0) return [];
      const sites: Array<() => string> = [];
      for (const s of eligibleSentences(doc)) {
        const lead = s.lead.trimEnd();
        if (lead === '' || lead.includes('**')) continue;
        sites.push(() => {
          s.lead = `**${lead}**${s.lead.slice(lead.length)}`;
          return lead;
        });
      }
      for (const l of doc.ends) {
        if (l.kind === EGG_KIND) continue;
        const next = wrap(l.text);
        if (next) {
          sites.push(() => {
            l.text = next;
            return next;
          });
        }
      }
      doc.foot.forEach((block, i) => {
        const next = wrap(block);
        if (next) {
          sites.push(() => {
            doc.foot[i] = next;
            return next;
          });
        }
      });
      return pickInOrder(sites, room, rng.shuffle).map((f) => f());
    },
  };
}

export { insertedSentence };
