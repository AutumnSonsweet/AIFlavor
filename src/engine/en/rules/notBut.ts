import { eligibleSentences } from '../../core/doc';
import type { Rule, Sentence } from '../../core/types';
import { clamp, pickInOrder } from '../../core/util';
import { NOT_BUT_TAILS } from '../data/styles';
import { CLAUSE_END, COPULA_SKIP } from '../data/words';
import type { EnPlan } from '../plan';
import { findAll, phraseRegex, wordsOf } from '../text';

const COPULA_RE = phraseRegex(['is', 'was', 'are', 'were']);

export interface Site {
  sentence: Sentence;
  /** Where the complement starts, after the copula and its space. */
  at: number;
  /** End of the clause that holds it. */
  clauseEnd: number;
}

/** First plain "X is Y" in the sentence, with a subject in front and two words after. */
export function findCopula(sentence: Sentence): Site | null {
  const body = sentence.body;
  if (/^[?]/.test(sentence.end) || /\bnot\s+(?:just|only)\b|\bisn['’]t\s+just\b/i.test(body)) {
    return null;
  }
  for (const hit of findAll(body, COPULA_RE)) {
    const clauseStart = Math.max(
      ...[',', ';', ':', '—', '–'].map((c) => body.lastIndexOf(c, hit.start) + 1),
    );
    if (wordsOf(body.slice(clauseStart, hit.start)).length === 0) continue;
    const space = /^\s+/.exec(body.slice(hit.end));
    if (!space) continue;
    const at = hit.end + space[0].length;
    const rest = body.slice(at);
    const cut = rest.search(CLAUSE_END);
    const clauseEnd = cut === -1 ? body.length : at + cut;
    const words = wordsOf(body.slice(at, clauseEnd));
    const next = (words[0] ?? '').toLowerCase();
    if (words.length < 2 || COPULA_SKIP.has(next) || /(?:ing|ed)$/.test(next)) continue;
    return { sentence, at, clauseEnd };
  }
  return null;
}

/** "This soup is my grandmother's recipe" becomes "... is not just ..., but a way of life". */
export const notBut: Rule<EnPlan> = {
  id: 'notBut',
  once: true,
  from: 'full',
  limit(_dose, n) {
    return clamp(n / 3, 1, 5);
  },
  apply(doc, { rng, limit, plan, bank }) {
    if (!plan.rewrite) return [];
    const sites: Site[] = [];
    for (const s of eligibleSentences(doc)) {
      const site = findCopula(s);
      if (site) sites.push(site);
    }
    const samples: string[] = [];
    for (const { sentence, at, clauseEnd } of pickInOrder(sites, limit, rng.shuffle)) {
      const tail = bank.take(rng, 'notBut', NOT_BUT_TAILS, Number.POSITIVE_INFINITY);
      if (!tail) break;
      const body = sentence.body;
      const complement = body.slice(at, clauseEnd).trimEnd();
      const rewritten = `${body.slice(0, at)}not just ${complement}, but ${tail}`;
      sentence.body = rewritten + body.slice(at + complement.length);
      samples.push(rewritten);
    }
    return samples;
  },
};
