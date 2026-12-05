import {
  buildDoc as buildDocWith,
  findSpans,
  makeSentence,
  PRIVATE_USE,
  type Protected,
  protectSpans,
  type Span,
} from '../core/doc';
import type { Doc, Sentence } from '../core/types';
import { BEFORE_NUMBER, BOUNDARY_ABBREVIATIONS, NEVER_END_ABBREVIATIONS } from './data/words';

const PLACEHOLDER_ONE = /[\u{E000}-\u{F8FF}]/u;

const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

export function countWords(text: string): number {
  const m = text.match(WORD_RE);
  return m ? m.length : 0;
}

export function hasLatin(text: string): boolean {
  return /[A-Za-z]{2,}/.test(text);
}

/** Characters that may not touch the edge of a matched word. */
export const WORD_CHARS = "\\p{L}\\p{N}_'’\\-";

export const PROTECT_SOURCE = [
  // fenced code, may span lines
  '```[\\s\\S]*?```',
  // inline code
  '`[^`\\n]+`',
  // quoted speech
  '"[^"\\n]*"',
  '“[^”\\n]*”',
  // curly single quotes: the closing mark is not followed by a letter, so don’t stays inside
  '‘[^‘\\n]{0,200}?’(?![\\p{L}])',
  // straight single quotes at a line start or after a space or bracket. The space comes
  // along, which is harmless. Apostrophes ("don't", "dogs' bowls") never open one.
  "(?:^|[ \\t(\\[])'(?=\\S)[^'\\n]{1,200}?'(?![\\p{L}\\p{N}])",
  // links, minus trailing punctuation
  '(?:[A-Za-z][A-Za-z0-9+.-]*://|www\\.)[^\\s<>"]*[^\\s<>".,;:!?)\\]\'’”]',
  // email addresses, then handles and hashtags
  '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}',
  '[@#][A-Za-z0-9_]+',
  // money, numbers, decimals, percentages, times, dates, ordinals, decades
  `[$£€¥]?[0-9]+(?:[,.:/-][0-9]+)*(?:[%‰]|(?:st|nd|rd|th|s|am|pm|k|m|h)(?![${WORD_CHARS}]))?`,
  // stray private-use characters from the input
  PRIVATE_USE,
].join('|');

/** Regions no rule may change: links, numbers, quotes, code, handles. */
export function findProtected(text: string): Span[] {
  return findSpans(text, PROTECT_SOURCE);
}

export function protect(text: string): Protected {
  return protectSpans(text, findProtected(text));
}

const TERMINATORS = '.!?…';
/** Closing marks that stick to the terminator in front of them. */
const CLOSERS = ')]’”\'"';

/** The word right before position `at`, dots included ("e.g", "U.S", "Dr"). */
function wordBefore(line: string, at: number): string {
  let i = at;
  while (i > 0 && /[A-Za-z.]/.test(line.charAt(i - 1))) i--;
  return line.slice(i, at);
}

/**
 * Whether the terminator run line[i..j) ends a sentence. `k` is where the next
 * sentence would start, after closers and spaces.
 */
function endsSentence(line: string, i: number, j: number, k: number): boolean {
  if (k >= line.length) return true;
  // No space after it: "Node.js", "e.g.this", "wait...what".
  if (!/\s/.test(line.charAt(k - 1))) return false;
  const next = line.charAt(k);
  // "e.g. this", "9 a.m. tomorrow", "and then... nothing".
  if (/[a-z]/.test(next)) return false;
  if (j - i === 1 && line.charAt(i) === '.') {
    const word = wordBefore(line, i);
    const bare = word.replace(/\.$/, '').toLowerCase();
    if (NEVER_END_ABBREVIATIONS.has(bare)) return false;
    // A lone initial: "J. K. Rowling".
    if (/^[A-Z]$/.test(word)) return false;
    // Dotted abbreviations ("U.S.", "Ph.D.") only end a sentence when we know they can.
    if (word.includes('.') && !BOUNDARY_ABBREVIATIONS.has(bare)) return false;
    // "Jan. 5", "No. 3": an abbreviation in front of a number.
    if (PLACEHOLDER_ONE.test(next) && BEFORE_NUMBER.has(bare)) return false;
  }
  return true;
}

/** A sentence counts for the rules when it has at least three words. */
function sentence(body: string, end: string): Sentence {
  return makeSentence(body, end, countWords(body) >= 3);
}

/** Split on . ! ? and …, but not inside abbreviations, initials or decimals. */
export function splitSentences(line: string): Sentence[] {
  const out: Sentence[] = [];
  let start = 0;
  let i = 0;
  const n = line.length;
  while (i < n) {
    if (!TERMINATORS.includes(line.charAt(i))) {
      i++;
      continue;
    }
    let j = i;
    while (j < n && TERMINATORS.includes(line.charAt(j))) j++;
    let k = j;
    while (k < n && CLOSERS.includes(line.charAt(k))) k++;
    const closersEnd = k;
    while (k < n && /\s/.test(line.charAt(k))) k++;
    if (endsSentence(line, i, j, k)) {
      out.push(sentence(line.slice(start, i), line.slice(i, k)));
      start = k;
      i = k;
    } else {
      i = Math.max(closersEnd, j);
    }
  }
  if (start < n) out.push(sentence(line.slice(start), ''));
  return out;
}

export function buildDoc(work: string): Doc {
  return buildDocWith(work, splitSentences);
}
