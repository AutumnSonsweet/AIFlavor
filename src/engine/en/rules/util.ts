import type { Dose, Sentence } from '../../core/types';
import { FAMILIES, HEDGES, KNOWLEDGE_HEDGE, SCENES, SUMMARY_LEADS } from '../data/styles';
import { CLASSIC_CONNECTIVES } from '../data/words';
import { lowerFirst, wordsOf } from '../text';

export { clamp, pickInOrder } from '../../core/util';

/** Longest canned line a pinch may use: one short sentence, not a paragraph. */
const PINCH_CHARS = 80;

/** The lines a dose may draw from: a pinch keeps to the short ones when there are any. */
export function forDose(pool: readonly string[], dose: Dose): readonly string[] {
  if (dose !== 'light') return pool;
  const short = pool.filter((l) => l.length <= PINCH_CHARS);
  return short.length > 0 ? short : pool;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]");
const strip = (s: string) => s.replace(/[\s,:;?!]+$/u, '');

/** Phrases a sentence may already open with. We do not stack a connector on top of them. */
export const OPENING_CONNECTIVE = new RegExp(
  `^(?:${[
    ...Object.values(FAMILIES).flatMap((f) => [...f.items, ...(f.last ? [f.last] : [])]),
    ...HEDGES,
    KNOWLEDGE_HEDGE,
    ...SCENES,
    ...SUMMARY_LEADS.recap,
    ...SUMMARY_LEADS.oneLine,
    ...SUMMARY_LEADS.top,
    ...CLASSIC_CONNECTIVES,
  ]
    .map(strip)
    .filter((s) => s.length > 0)
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join('|')})(?![\\p{L}'’])`,
  'iu',
);

/** Sentences that take no lead: they open with a connective already, or with a greeting. */
export const NO_LEAD = new RegExp(
  `${OPENING_CONNECTIVE.source}|^(?:hey|hi|hello|dear)(?![\\p{L}'’])`,
  'iu',
);

const MAX_WORDS = 24;

/** "Hey," "So," "Okay so," and the like: how a message starts, not what it says. */
const INTERJECTION =
  /^(?:(?:hey|hi|hello)(?:\s+(?:there|guys|all|everyone|[A-Z][a-z]+))?|so|well|okay|ok|oh|yeah|alright|anyway|um+|ugh)\s*(?:[,!.…]+\s*|\s+(?=so\b))/iu;

/**
 * A sentence said again, trimmed to a sensible length and without a leading
 * "Hey,". The first word is lowercased for going after a comma lead such as
 * "In summary, "; with `lower` false it keeps its capital, for after a colon.
 */
export function restate(body: string, lower = true): string {
  let text = body.trim();
  for (
    let m = INTERJECTION.exec(text);
    m && m[0].length < text.length;
    m = INTERJECTION.exec(text)
  ) {
    const rest = text.slice(m[0].length);
    text = rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  const words = text.split(/\s+/);
  if (words.length > MAX_WORDS) {
    const head = words.slice(0, MAX_WORDS).join(' ');
    const comma = head.lastIndexOf(',');
    text = comma >= 20 ? head.slice(0, comma) : head;
  }
  text = text.replace(/[\s,;:—–-]+$/u, '');
  return lower ? lowerFirst(text) : text;
}

/**
 * The sentence a summary says again: the first (or last) statement with some
 * substance, so we never sum up a text with a lone "Hey there".
 */
export function gist(sentences: readonly Sentence[], from: 'first' | 'last'): Sentence | undefined {
  const list = (from === 'first' ? sentences : [...sentences].reverse()).filter(
    (s) => !/^\s*\?/.test(s.end),
  );
  const all = list.length > 0 ? list : sentences;
  return (
    all.find((s) => wordsOf(s.orig).length >= 6) ??
    [...all].sort((a, b) => wordsOf(b.orig).length - wordsOf(a.orig).length)[0]
  );
}

/** Make sure a sentence ends with a full stop and a space before something goes after it. */
export function close(s: Sentence): void {
  if (s.end.trim() === '') s.end = `.${s.end}`;
  if (!/\s$/.test(s.end)) s.end = `${s.end} `;
}

/** Before a tail goes in front of the end: no trailing space in the body, and a full stop. */
export function closeForTail(s: Sentence): void {
  s.body = s.body.trimEnd();
  if (s.end.trim() === '') s.end = `.${s.end}`;
}
