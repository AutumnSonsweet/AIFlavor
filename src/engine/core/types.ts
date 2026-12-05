import type { Ingredients } from './label';
import type { Rng } from './rng';

export type Dose = 'light' | 'medium' | 'full';

export const DOSES: readonly Dose[] = ['light', 'medium', 'full'];

export function isDose(value: unknown): value is Dose {
  return value === 'light' || value === 'medium' || value === 'full';
}

export function doseLevel(dose: Dose): number {
  return DOSES.indexOf(dose);
}

export interface RuleHit {
  rule: string;
  count: number;
  /** What the rule changed or inserted, one entry per hit. For debugging and tests. */
  samples: string[];
}

export interface FlavorOptions {
  dose: Dose;
  seed: number;
  /**
   * Force the answer styles instead of drawing them from the seed. For tests and
   * calibration runs; unknown ids are ignored.
   */
  styles?: readonly string[];
  /**
   * Force the shape of the answer instead of taking the seed's: "list",
   * "versions" and so on. Same purpose; an unknown shape is ignored, and one the
   * text is too short or too long for gives way as it would anyway.
   */
  shape?: string;
  /**
   * Later spoonfuls, in order. Each one seasons the result again on top of the
   * last, at the same dose, without repeating a line already in it.
   */
  spoons?: readonly Spoonful[];
}

export interface Spoonful {
  seed: number;
  /** Stir instead of pour: emphasis and word swaps, no new canned lines. */
  stir?: boolean;
}

export interface FlavorResult {
  /** Flavored text with light Markdown (**bold**, numbered headings). */
  output: string;
  /** AI concentration, 0 to 99.9, one decimal. */
  score: number;
  applied: RuleHit[];
  /** True when the input was longer than MAX_CHARS and got cut. */
  truncated: boolean;
  /** The answer styles this output was written in, primary first. */
  styles: string[];
  /** The shape the answer took: "classic", "list", "versions"… Empty for empty input. */
  shape: string;
}

/**
 * One sentence of working text. `body` may contain placeholder characters
 * that stand for protected regions; rules must never remove them.
 */
export interface Sentence {
  /** Connector inserted in front, e.g. "首先，" or "Furthermore, ". */
  lead: string;
  body: string;
  /** Body as it came in, before any rule touched it. */
  orig: string;
  /** Emphasis inserted before the end punctuation, e.g. "——这一点至关重要". */
  tail: string;
  /** Terminal punctuation plus closing marks and trailing spaces. May be empty. */
  end: string;
  /** Added by a rule. Other rules leave it alone. */
  inserted: boolean;
  /** Real text the rules may work on. Decided by the language when the sentence is cut. */
  eligible: boolean;
}

export interface Paragraph {
  sentences: Sentence[];
  /** No real text in it (code block, lone number, emoji only). Rules skip it. */
  inert: boolean;
  /** Markdown heading line shown above the paragraph, or empty. */
  heading: string;
  /** When set, the paragraph renders as a list, one sentence per line. */
  bullets: string[] | null;
}

/** A canned line above or below the text, and the kind it was drawn as. */
export interface FrameLine {
  kind: string;
  text: string;
}

export interface Doc {
  /** A hook line above everything else, as a social post has. Empty for most answers. */
  title: string;
  /** Blocks before the body, in order: thinking aloud, opener, restating the request. */
  head: string[];
  /** Blocks between the opening and the body: a summary given up front. */
  top: string[];
  paragraphs: Paragraph[];
  /** Blocks after the body and before the closing lines: the summary. */
  foot: string[];
  /** The opening lines the head is made of, so a later spoonful can add to them. */
  opens: FrameLine[];
  /** Closing lines, rendered last in their usual order: disclaimer, sign-off, offer. */
  ends: FrameLine[];
  /** Hashtags under everything. */
  tags: string[];
}

/** Decisions made once per output, before any rule runs. */
export interface Plan {
  /** Answer styles, primary first. One or two. */
  styles: readonly string[];
  /** The shape of the answer, when the language plans one. */
  shape?: string;
}

/**
 * Hands out canned lines so that nothing repeats inside one output and no
 * category floods it.
 */
export interface Bank {
  /** An unused line from `pool`, or null when the pool or the category's quota is used up. */
  take(rng: Rng, category: string, pool: readonly string[], cap?: number): string | null;
  /** Mark a line as used without taking it from a pool. */
  use(category: string, line: string): void;
  has(line: string): boolean;
  count(category: string): number;
  /** Lines taken across the categories of one kind: "mid:report", "mid:poetic"… for "mid". */
  total(kind: string): number;
}

export interface RuleContext<P extends Plan = Plan> {
  dose: Dose;
  rng: Rng;
  /** Number of eligible sentences in the input. */
  eligible: number;
  /** Most places the rule may touch this time. */
  limit: number;
  plan: P;
  bank: Bank;
  /** 0 for the first seasoning, 1 for the first extra spoonful, and so on. */
  spoon?: number;
  /** The original text behind a placeholder character, or '' for any other character. */
  protectedText(ch: string): string;
}

export interface Rule<P extends Plan = Plan> {
  id: string;
  /** Lowest dose at which the rule runs. */
  from: Dose;
  /** A set piece: once it has changed a text, later spoonfuls leave it out. */
  once?: boolean;
  /** Most places the rule may touch for this dose and input size. */
  limit(dose: Dose, eligible: number): number;
  /** Mutates the doc. Returns one sample string per hit. */
  apply(doc: Doc, ctx: RuleContext<P>): string[];
}

export interface PlanInput {
  seed: number;
  dose: Dose;
  /** Number of eligible sentences. */
  eligible: number;
  /** The working text (protected regions replaced by placeholders). */
  text: string;
  /** Styles asked for by the caller, already checked against the language's list. */
  forced: readonly string[];
  /** A shape asked for by the caller, instead of the seed's. Medium and full doses only. */
  shape?: string;
  /** 0 for the first seasoning, then the number of the extra spoonful. */
  spoon?: number;
  /** How many more opening and closing lines the text has room for. */
  room?: { open: number; end: number };
  /** Opening and closing kinds the text already has. A spoonful draws other ones. */
  taken?: readonly string[];
  /** A spoonful that stirs: no new canned lines. */
  stir?: boolean;
}

/** Everything the pipeline needs to know about one language. */
export interface Language<P extends Plan = Plan> {
  /** Regex source (no flags) for regions no rule may change. Compiled with "gu". */
  protect: string;
  /** Cut one line of working text into sentences, marking which ones the rules may use. */
  split(line: string): Sentence[];
  /** Ids of the answer styles this language knows. */
  styles: readonly string[];
  /** Decide the styles and the overall shape for one output. */
  plan(input: PlanInput): P;
  rules: readonly Rule<P>[];
  score(text: string): number;
}

/** What the page needs from an engine. Each page loads exactly one. */
export interface Engine {
  flavor(text: string, opts: FlavorOptions): FlavorResult;
  score(text: string): number;
  /** What a flavoring added to `before` to make `after`, for the ingredient list. */
  ingredients(before: string, after: string): Ingredients;
  /** True when the text has something this language's rules can work on. */
  detect(text: string): boolean;
}
