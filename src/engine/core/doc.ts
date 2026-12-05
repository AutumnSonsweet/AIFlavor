import type { Doc, Paragraph, Sentence } from './types';

export const MAX_CHARS = 5000;

export interface Prepared {
  text: string;
  truncated: boolean;
}

/** Trim, unify line breaks, cut to MAX_CHARS code points. */
export function prepare(input: string): Prepared {
  const normalized = input.replace(/\r\n?|\u{2028}|\u{2029}/gu, '\n').trim();
  if (normalized.length <= MAX_CHARS) return { text: normalized, truncated: false };
  const points = Array.from(normalized);
  if (points.length <= MAX_CHARS) return { text: normalized, truncated: false };
  return { text: points.slice(0, MAX_CHARS).join('').trim(), truncated: true };
}

export function codePointLength(text: string): number {
  let n = 0;
  for (const _ of text) n++;
  return n;
}

// Placeholders live in the BMP private use area. Any such character already in the input
// is itself treated as a protected region, so the working text only ever holds ours.
const PH_BASE = 0xe000;
const PH_MAX = 0xf8ff - PH_BASE + 1;
export const PLACEHOLDER_RE = /[\u{E000}-\u{F8FF}]/gu;
/** Every language adds this, so stray private-use characters get protected too. */
export const PRIVATE_USE = '[\\uE000-\\uF8FF]';

export interface Span {
  start: number;
  end: number;
  text: string;
}

/** Regions no rule may change, found with the language's pattern. */
export function findSpans(text: string, source: string): Span[] {
  // Multiline, so a pattern may anchor at the start of any line.
  const re = new RegExp(source, 'gmu');
  const spans: Span[] = [];
  for (const m of text.matchAll(re)) {
    if (m[0] === '') continue;
    const start = m.index ?? 0;
    spans.push({ start, end: start + m[0].length, text: m[0] });
    if (spans.length >= PH_MAX) break;
  }
  return spans;
}

export interface Protected {
  work: string;
  slots: string[];
}

export function protectSpans(text: string, spans: readonly Span[]): Protected {
  if (spans.length === 0) return { work: text, slots: [] };
  const slots: string[] = [];
  let work = '';
  let pos = 0;
  for (const span of spans) {
    work += text.slice(pos, span.start);
    work += String.fromCharCode(PH_BASE + slots.length);
    slots.push(span.text);
    pos = span.end;
  }
  work += text.slice(pos);
  return { work, slots };
}

export function restore(work: string, slots: readonly string[]): string {
  if (slots.length === 0) return work;
  return work.replace(PLACEHOLDER_RE, (ch) => slots[ch.charCodeAt(0) - PH_BASE] ?? ch);
}

export function makeSentence(body: string, end: string, eligible: boolean): Sentence {
  return { lead: '', body, orig: body, tail: '', end, inserted: false, eligible };
}

/** A sentence a rule made up. Nothing else touches it. */
export function insertedSentence(body: string, end: string): Sentence {
  return { lead: '', body, orig: body, tail: '', end, inserted: true, eligible: false };
}

export function isEligible(s: Sentence): boolean {
  return s.eligible && !s.inserted;
}

export function makeParagraph(sentences: Sentence[]): Paragraph {
  return {
    sentences,
    inert: !sentences.some(isEligible),
    heading: '',
    bullets: null,
  };
}

/** Each non-empty line becomes a paragraph. */
export function buildDoc(work: string, split: (line: string) => Sentence[]): Doc {
  const paragraphs: Paragraph[] = [];
  for (const raw of work.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    paragraphs.push(makeParagraph(split(line)));
  }
  return { title: '', head: [], top: [], paragraphs, foot: [], opens: [], ends: [], tags: [] };
}

export function eligibleSentences(doc: Doc): Sentence[] {
  const out: Sentence[] = [];
  for (const p of doc.paragraphs) {
    if (p.inert) continue;
    for (const s of p.sentences) if (isEligible(s)) out.push(s);
  }
  return out;
}

export function renderSentence(s: Sentence): string {
  return `${s.lead}${s.body}${s.tail}${s.end}`;
}

/**
 * The items of a list: each real sentence on its own line, with the sentences a
 * rule dropped in after it kept on the same line.
 */
export function listItems(sentences: readonly Sentence[]): string[] {
  const items: string[] = [];
  for (const s of sentences) {
    const text = renderSentence(s);
    const last = items.length - 1;
    if (s.inserted && last >= 0) items[last] += text;
    else items.push(text);
  }
  return items.map((t) => t.trim());
}

function renderParagraph(p: Paragraph): string {
  let text: string;
  const bullets = p.bullets;
  if (bullets && bullets.length > 0) {
    text = listItems(p.sentences)
      .map((t, i) => `${bullets[i % bullets.length] ?? ''} ${t}`)
      .join('\n');
  } else {
    text = p.sentences.map(renderSentence).join('').trimEnd();
  }
  return p.heading ? `${p.heading}\n${text}` : text;
}

/** Blocks are separated by a blank line. */
export function renderDoc(doc: Doc): string {
  const parts = [
    doc.title,
    ...doc.head,
    ...doc.top,
    ...doc.paragraphs.map(renderParagraph),
    ...doc.foot,
    ...doc.ends.map((e) => e.text),
    ...doc.tags,
  ];
  return parts.filter((p) => p.length > 0).join('\n\n');
}
