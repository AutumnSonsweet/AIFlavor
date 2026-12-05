export type Lang = 'zh' | 'en';

/** Lines under the meter, from highest reading to lowest. */
export interface MeterNotes {
  max: string;
  t90: string;
  t70: string;
  t40: string;
  t20: string;
  low: string;
}

/** Text drawn on the before/after image. */
export interface CardText {
  /** The site name and its one-line tagline, as in each page's header. */
  brand: string;
  tagline: string;
  before: string;
  after: string;
  label: string;
  site: string;
  font: string;
  /** Most characters of each side before the image cuts them. */
  originalMax: number;
  flavoredMax: number;
  /** Cut at a space instead of mid-word. */
  words: boolean;
}

/** The nutrition table under the result and on the image. */
export interface LabelText {
  /** The writer's own text, as the table names it */
  own: string;
  /** One name per tell id. */
  names: Readonly<Record<string, string>>;
  table: { title: string; item: string; serving: string; per: string; ai: string; unit: string };
  /** Units the per column counts in: 100 characters, or 100 words. */
  per: number;
}

/** The meter before anything is added: the text's own reading. */
export interface RawText {
  /** Beside the meter label */
  tag: string;
  /** Lines under the number, from the highest reading down. */
  t70: string;
  t40: string;
  t20: string;
  low: string;
}

/** UI text the script writes. Static text lives in each page's HTML. */
export interface Strings {
  lang: Lang;
  empty: string;
  jammed: string;
  oops: string;
  truncated: string;
  wrongScript: string;
  /** Shown when another spoonful would be too much. */
  tooSalty: string;
  copied: string;
  copyFailed: string;
  shareFailed: string;
  share: string;
  sharing: string;
  shareTipTouch: string;
  original(score: string): string;
  meterSr(score: string, note: string): string;
  notes: MeterNotes;
  raw: RawText;
  card: CardText;
}
