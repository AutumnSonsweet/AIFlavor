import { everywhere, type TellSpec } from '../core/label';
import { AI_WORDS, CLASSIC_BOILERPLATE, CONNECTORS, STRONG_CONNECTORS } from './data/score';
import {
  END,
  INSERTS,
  MORALS,
  MOTTO,
  OPEN,
  SECTION_TITLES,
  TABLE,
  THINK_EGG,
  THINK_MORE,
  TITLES,
} from './data/styles';
import { CONTRACTIONS } from './data/words';
import { wordsOf } from './text';

/** Upper bound on purpose. The UI says we keep 0.1% of the human in there. */
export const MAX_SCORE = 99.9;

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]");
}

function listRegex(items: readonly string[], suffix = ''): RegExp {
  const body = [...items]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join('|');
  return new RegExp(`\\b(?:${body})${suffix}`, 'gi');
}

/** A phrase that also matches with its contractions spelled out ("here's" or "here is"). */
function flexible(phrase: string): string {
  return phrase
    .split(/\s+/)
    .map((w) => {
      const full = CONTRACTIONS[w.toLowerCase().replace(/’/g, "'")];
      if (!full) return escapeRegex(w);
      const alts = [w, full, ...(full.endsWith(' is') ? [full.replace(/ is$/, ' has')] : [])];
      return `(?:${alts.map(escapeRegex).join('|')})`;
    })
    .join('\\s+');
}

/** The longest stretch of a canned line without a template slot or a punctuation mark. */
function core(line: string): string {
  const parts = line
    .split(/\{[a-z]+\}|[,.!?:;—–()>]+/u)
    .map((p) => p.trim())
    .filter((p) => wordsOf(p).length >= 3);
  return parts.sort((a, b) => b.length - a.length)[0] ?? '';
}

const pool = (table: Readonly<Record<string, readonly string[]>>, keys: readonly string[]) =>
  keys.flatMap((k) => table[k] ?? []);

/**
 * Whole canned sentences in the classic assistant register: openings,
 * sign-offs, disclaimers and stock lines. One match per line, so the count is
 * roughly "how many chatbot sentences are in here".
 */
const CLASSIC = [
  ...pool(OPEN, [
    'praise',
    'announce',
    'restate',
    'lyric',
    'blunt',
    'comfort',
    'balanced',
    'selfie',
    'think',
    'intro',
    'versions',
  ]),
  ...THINK_MORE,
  THINK_EGG,
  ...TITLES,
  ...Object.values(END).flat(),
  ...Object.values(MOTTO).flat(),
  ...MORALS,
  ...['mid', 'paraEnd', 'selfie'].flatMap((k) => Object.values(INSERTS[k] ?? {}).flat()),
];

/** Canned lines in a softer, chattier register. Detectors notice them less. */
const SOFT = [...pool(OPEN, ['ack']), ...Object.values(INSERTS.tail ?? {}).flat()];

function linesRe(cores: readonly string[], extra: readonly string[] = []): RegExp {
  return new RegExp(
    [...new Set(cores.filter((c) => c.length > 0))]
      .sort((a, b) => b.length - a.length)
      .map(flexible)
      .concat(extra)
      .join('|'),
    'gim',
  );
}
const BOILERPLATE_RE = linesRe(
  [...CLASSIC.map(core), ...CLASSIC_BOILERPLATE],
  [...SECTION_TITLES, ...TABLE.titles].map((t) => `^${escapeRegex(t)}$`),
);
const SOFT_RE = linesRe(SOFT.map(core));

const STRONG_RE = new RegExp(listRegex(STRONG_CONNECTORS, '(?:,|\\s+that\\b)').source, 'i');
const CONNECTOR_RE = listRegex(CONNECTORS, '(?:,|\\s+that\\b)');
const AI_WORD_RE = listRegex(AI_WORDS, '\\b');
const CONTRACTION_RE = listRegex(
  Object.keys(CONTRACTIONS).filter((k) => !/^(?:it|that|there|here|what|he|she|let)'s$/.test(k)),
  '\\b',
);
const CONTRAST_RE =
  /\bnot\s+just\b[^.!?\n]{1,100}?\bbut\b|\bnot\s+only\b[^.!?\n]{1,100}?\bbut\s+also\b|\b(?:it['’]s|it\s+is|this\s+is)\s+about\s+[^.!?\n,]+,\s*[^.!?\n,]+,\s*and\b/gi;
const STRUCTURE_RE = /\*\*[^*\n]+\*\*|^\s*(?:\*\*)?\d+[.)]|^#{1,6}\s|^\s*[-*•]\s/gm;
const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const DASH_RE = /—/g;
const FIRST_PERSON_RE = /\b(?:I|me|my)\b/g;

/** What the ingredient list names, in the order it lists ties. */
export const TELLS: readonly TellSpec[] = [
  { id: 'canned', res: [BOILERPLATE_RE, SOFT_RE] },
  { id: 'contrast', res: [CONTRAST_RE] },
  { id: 'dashes', res: [DASH_RE] },
  { id: 'connectors', res: [everywhere(CONNECTOR_RE)] },
  { id: 'bold', res: [/\*\*[^*\n]+\*\*/g] },
  { id: 'headings', res: [/^\s*(?:\*\*)?\d+[.)]|^#{1,6}\s|^\s*[-*•]\s/gm] },
  { id: 'bigWords', res: [everywhere(AI_WORD_RE)] },
  { id: 'emoji', res: [EMOJI_RE] },
];
const CASUAL_RE =
  /\b(?:lol|lmao|haha\w*|omg|gonna|wanna|gotta|kinda|tbh|idk|btw)\b|[!?]{2,}|\.{3,}|…/gi;
/** A lowercase "i" on its own: case matters here, so it has no `i` flag. */
const LOWER_I_RE = /(?:^|\s)i(?=[\s'’])/gm;
const SENTENCE_SPLIT_RE = /[.!?\n]+(?:\s+|$)/;

export interface Features {
  boilerplate: number;
  softLines: number;
  strongConnector: number;
  connectors: number;
  aiWords: number;
  structure: number;
  emoji: number;
  dashes: number;
  contrast: number;
  contractions: number;
  firstPerson: number;
  casual: number;
  meanSentLen: number;
  lengthCV: number;
}

function count(text: string, re: RegExp): number {
  const m = text.match(re);
  return m ? m.length : 0;
}

/** Words per sentence, cutting at end marks and line breaks. */
export function sentenceLengths(text: string): number[] {
  return text
    .split(SENTENCE_SPLIT_RE)
    .map((s) => wordsOf(s).length)
    .filter((n) => n > 0);
}

/**
 * Cheap signals a browser can count. "Per 100" counts are per 100 words, with
 * short texts treated as 40 words long. Canned lines and dashes are counted
 * that way too, so one stock sentence weighs less in a long email.
 */
export function analyze(text: string): Features {
  const words = Math.max(wordsOf(text).length, 1);
  const per = 100 / Math.max(words, 40);
  const lengths = sentenceLengths(text);
  const n = lengths.length;
  const mean = n > 0 ? lengths.reduce((a, b) => a + b, 0) / n : 0;
  const sd = n > 0 ? Math.sqrt(lengths.reduce((a, b) => a + (b - mean) ** 2, 0) / n) : 0;
  return {
    boilerplate: Math.min(count(text, BOILERPLATE_RE), 8) * per,
    softLines: Math.min(count(text, SOFT_RE), 6) * per,
    strongConnector: STRONG_RE.test(text) ? 1 : 0,
    connectors: count(text, CONNECTOR_RE) * per,
    aiWords: count(text, AI_WORD_RE) * per,
    structure: Math.min(count(text, STRUCTURE_RE), 8),
    emoji: Math.min(count(text, EMOJI_RE), 10),
    dashes: Math.min(count(text, DASH_RE), 6) * per,
    contrast: Math.min(count(text, CONTRAST_RE), 4),
    contractions: count(text, CONTRACTION_RE) * per,
    firstPerson: count(text, FIRST_PERSON_RE) * per,
    casual: (count(text, CASUAL_RE) + count(text, LOWER_I_RE)) * per,
    meanSentLen: Math.min(mean, 60) / 10,
    lengthCV: n >= 3 && mean > 0 ? Math.min(sd / mean, 2) : 1,
  };
}

/**
 * Logistic model fitted to an open-source detector (Fakespot's RoBERTa AI-text
 * detector) on human-written texts from before 2022 and their flavored
 * versions. The meter says how much a flavoring moved the text, not whether
 * any text is AI. Connectors are counted but weigh nothing: that detector
 * barely reacts to them.
 */
export const WEIGHTS: Readonly<{ bias: number } & Features> = {
  bias: -0.982,
  boilerplate: 1.127,
  softLines: 1.182,
  strongConnector: -0.101,
  connectors: 0,
  aiWords: 0.121,
  structure: 0.305,
  emoji: 0.125,
  dashes: -1.246,
  contrast: 0.166,
  contractions: 0.266,
  firstPerson: -0.179,
  casual: -0.066,
  meanSentLen: 0.074,
  lengthCV: 0.646,
};

export function logit(f: Features): number {
  let z = WEIGHTS.bias;
  for (const key of Object.keys(f) as Array<keyof Features>) z += WEIGHTS[key] * f[key];
  return z;
}

/** AI concentration of an English text, 0 to 99.9 with one decimal. */
export function score(text: string): number {
  if (!text.trim()) return 0;
  const z = logit(analyze(text));
  const raw = MAX_SCORE / (1 + Math.exp(-z));
  const rounded = Math.round(raw * 10) / 10;
  if (!Number.isFinite(rounded)) return 0;
  return Math.min(MAX_SCORE, Math.max(0, rounded));
}
