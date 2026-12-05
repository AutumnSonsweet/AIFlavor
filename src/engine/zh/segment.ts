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

/** Sentence terminators. Quotes and book-title marks are protected, so their insides never split. */
const TERMINATORS = '。！？!?…';
/** Closing marks that stick to the terminator in front of them. */
const CLOSERS = '”’」』）)]】';

const HAN_RE = /\p{Script=Han}/gu;
const HAN_ONE_RE = /\p{Script=Han}/u;

export function countHan(text: string): number {
  const m = text.match(HAN_RE);
  return m ? m.length : 0;
}

export function hasHan(text: string): boolean {
  return HAN_ONE_RE.test(text);
}

const DIGIT = '[0-9０-９]';
export const PROTECT_SOURCE = [
  // fenced code, may span lines
  '```[\\s\\S]*?```',
  // inline code
  '`[^`\\n]+`',
  // quoted speech and titles
  '“[^”\\n]*”',
  '「[^」\\n]*」',
  '『[^』\\n]*』',
  '‘[^’\\n]*’',
  '"[^"\\n]*"',
  '《[^》\\n]*》',
  '〈[^〉\\n]*〉',
  // links
  '(?:[A-Za-z][A-Za-z0-9+.-]*://|www\\.)[!-~]+',
  // dates written the Chinese way
  `${DIGIT}{1,4}年(?:${DIGIT}{1,2}月(?:${DIGIT}{1,2}[日号])?)?`,
  `${DIGIT}{1,2}月${DIGIT}{1,2}[日号]`,
  // numbers, decimals, percentages, times, ISO dates
  `${DIGIT}+(?:,[0-9]{3})*(?:[.．:：/／-]${DIGIT}+)*[%％‰]?`,
  // stray private-use characters from the input
  PRIVATE_USE,
].join('|');

/** Regions no rule may change: links, numbers, quotes, titles, code. */
export function findProtected(text: string): Span[] {
  return findSpans(text, PROTECT_SOURCE);
}

export function protect(text: string): Protected {
  return protectSpans(text, findProtected(text));
}

/** "王老师您好，我是林小满": a greeting, which nobody rewrites. */
const GREETING = /^[^，,。！？]{0,10}(?:您好|你好)|^(?:亲爱的|尊敬的)/;

/** A sentence counts for the rules when it has at least two Han characters and is not a greeting. */
function sentence(body: string, end: string): Sentence {
  const han = countHan(body);
  return makeSentence(body, end, han >= 2 && !(GREETING.test(body) && han <= 16));
}

export function splitSentences(line: string): Sentence[] {
  const out: Sentence[] = [];
  let body = '';
  let i = 0;
  const n = line.length;
  while (i < n) {
    const ch = line.charAt(i);
    if (TERMINATORS.includes(ch)) {
      let j = i;
      while (j < n && TERMINATORS.includes(line.charAt(j))) j++;
      while (j < n && CLOSERS.includes(line.charAt(j))) j++;
      while (j < n && /\s/.test(line.charAt(j))) j++;
      out.push(sentence(body, line.slice(i, j)));
      body = '';
      i = j;
    } else {
      body += ch;
      i++;
    }
  }
  if (body) out.push(sentence(body, ''));
  return out;
}

export function buildDoc(work: string): Doc {
  return buildDocWith(work, splitSentences);
}
