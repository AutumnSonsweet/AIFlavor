import type { Doc, Rule } from '../../core/types';
import { CONTRACTIONS, HAD_NEXT, HAS_NEXT, KEEP_BEFORE } from '../data/words';
import type { EnPlan } from '../plan';
import { findAll, matchCase, phraseRegex } from '../text';

const CONTRACTION_RE = phraseRegex(Object.keys(CONTRACTIONS));

/** Spell a contraction out. "'s" and "'d" depend on the word after it. */
export function expand(word: string, following: string): string | null {
  const key = word.toLowerCase().replace(/’/g, "'");
  let full = CONTRACTIONS[key];
  if (!full || KEEP_BEFORE[key]?.test(following)) return null;
  if (key.endsWith("'s") && HAS_NEXT.test(following)) full = full.replace(/ is$/, ' has');
  if (key.endsWith("'d") && HAD_NEXT.test(following)) full = full.replace(/ would$/, ' had');
  return matchCase(word, full);
}

/** Every contraction in a piece of text, spelled out. */
export function formalize(text: string, samples: string[]): string {
  let out = text;
  for (const hit of findAll(out, CONTRACTION_RE).reverse()) {
    const full = expand(hit.text, out.slice(hit.end));
    if (!full) continue;
    out = out.slice(0, hit.start) + full + out.slice(hit.end);
    samples.push(`${hit.text}→${full}`);
  }
  return out;
}

function eachText(doc: Doc, fix: (t: string) => string): void {
  doc.title = fix(doc.title);
  doc.head = doc.head.map(fix);
  doc.top = doc.top.map(fix);
  doc.foot = doc.foot.map(fix);
  for (const l of doc.ends) l.text = fix(l.text);
  for (const p of doc.paragraphs) {
    if (p.inert) continue;
    for (const s of p.sentences) {
      s.lead = fix(s.lead);
      s.body = fix(s.body);
      s.tail = fix(s.tail);
    }
  }
}

/**
 * Formal register: "I'm" becomes "I am", "don't" becomes "do not". Runs last,
 * so the lines the other rules added get the same treatment as the user's text.
 */
export const formal: Rule<EnPlan> = {
  id: 'formal',
  from: 'full',
  limit() {
    return Number.POSITIVE_INFINITY;
  },
  apply(doc) {
    const samples: string[] = [];
    eachText(doc, (t) => formalize(t, samples));
    return samples;
  },
};
