import { VOCAB } from './data/vocab';
import { LOWERABLE } from './data/words';
import { WORD_CHARS } from './segment';

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function phraseSource(phrase: string): string {
  return escapeRegex(phrase).replace(/ /g, '\\s+').replace(/'/g, "['’]");
}

/**
 * Regex for lowercase phrases as whole words, longest first. Group 1 is the
 * character in front (or nothing at the start), group 2 the phrase. No
 * lookbehind, since Safari 16.0 does not have it.
 */
export function phraseRegex(phrases: string | readonly string[]): RegExp {
  const list = (typeof phrases === 'string' ? [phrases] : [...phrases]).sort(
    (a, b) => b.length - a.length,
  );
  const body = list.map(phraseSource).join('|');
  return new RegExp(`(^|[^${WORD_CHARS}])(${body})(?=$|[^${WORD_CHARS}])`, 'giu');
}

export interface Hit {
  start: number;
  end: number;
  text: string;
}

/** Every whole-word occurrence of `re` (from phraseRegex) in `text`. */
export function findAll(text: string, re: RegExp): Hit[] {
  const hits: Hit[] = [];
  re.lastIndex = 0;
  for (const m of text.matchAll(re)) {
    const start = (m.index ?? 0) + (m[1] ?? '').length;
    const word = m[2] ?? '';
    if (word) hits.push({ start, end: start + word.length, text: word });
  }
  return hits;
}

/** Copy the capitals of `original` onto `replacement`: all caps, first capital or as written. */
export function matchCase(original: string, replacement: string): string {
  const letters = original.replace(/[^A-Za-z]/g, '');
  if (letters.length > 1 && letters === letters.toUpperCase()) return replacement.toUpperCase();
  if (/^[A-Z]/.test(original)) return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  return replacement;
}

/** Plain words, plus the first word of every vocab replacement (we put those there ourselves). */
const lowerable = new Set([
  ...LOWERABLE,
  ...VOCAB.flatMap((e) => (typeof e.to === 'string' ? [e.to] : e.to))
    .map((to) => (/^[A-Za-z]+/.exec(to)?.[0] ?? '').toLowerCase())
    .filter((w) => w !== 'i'),
]);

/**
 * Lowercase the first word when something is about to go in front of it,
 * unless it is "I", an acronym, a name or anything we do not know.
 */
export function lowerFirst(body: string): string {
  const m = /^([A-Z][a-z]*)(?:['’][a-z]+)?(?![A-Za-z])/.exec(body);
  if (!m) return body;
  const base = m[1] ?? '';
  if (base === 'I' || !lowerable.has(base.toLowerCase())) return body;
  return body.charAt(0).toLowerCase() + body.slice(1);
}

/** "a" or "an" for the word that follows, by how it usually sounds. */
export function articleFor(next: string): 'a' | 'an' {
  const w = next.toLowerCase();
  if (/^(?:hour|honest|honou?r|heir)/.test(w)) return 'an';
  if (/^(?:uni|use|usu|ura|ure|uti|eu|ewe|one|once|ubiq)/.test(w)) return 'a';
  return /^[aeiou]/.test(w) ? 'an' : 'a';
}

/**
 * When `prefix` ends with a lone "a" or "an", make it agree with `next`.
 * Keeps the article's capital.
 */
export function fixArticle(prefix: string, next: string): string {
  const m = /(^|[^A-Za-z])(a|an|A|An|AN)(\s+)$/.exec(prefix);
  if (!m) return prefix;
  const article = m[2] ?? '';
  const want = articleFor(next);
  if (article.toLowerCase() === want) return prefix;
  let fixed: string = want;
  if (article === 'AN' || (article === 'A' && /^[A-Z]{2}/.test(next))) fixed = want.toUpperCase();
  else if (/^[A-Z]/.test(article)) fixed = want === 'an' ? 'An' : 'A';
  const at = prefix.length - (m[3] ?? '').length - article.length;
  return prefix.slice(0, at) + fixed + prefix.slice(at + article.length);
}

/** Replacement text minus a trailing comma when punctuation already follows. */
export function dropComma(replacement: string, following: string): string {
  if (replacement.endsWith(',') && (following.trim() === '' || /^\s*[,;:.!?]/.test(following))) {
    return replacement.slice(0, -1);
  }
  return replacement;
}

export function wordsOf(text: string): string[] {
  return text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? [];
}
