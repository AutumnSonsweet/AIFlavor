import { eligibleSentences } from '../../core/doc';
import type { Rule, Sentence } from '../../core/types';
import { NOT_BUT_TAILS } from '../data/styles';
import type { ZhPlan } from '../plan';
import { countHan } from '../segment';
import { clamp, pickInOrder } from './util';

/** Characters that turn 是 into part of another word (就是, 但是, 还是, 像是 ...). */
const SKIP_BEFORE = '不就还但可于要总只真倒凡若硬算或正都也而便乃即却竟老像又更先光其别者论管怕使';
/** Characters after 是 that mean it is not a plain copula (是否, 是的, 是吗 ...). */
const SKIP_AFTER = '不否的非吧啊呀么吗嘛是';
const CLAUSE_BREAK = /[，,；;：:]/;

interface Site {
  sentence: Sentence;
  /** Index of 是 inside the body. */
  at: number;
  /** End of the clause that holds it. */
  clauseEnd: number;
}

/** First plain "X是Y" inside each clause of the body. */
export function findCopula(sentence: Sentence): Site | null {
  const body = sentence.body;
  if (body.includes('不仅') || body.includes('不是') || body.includes('而是')) return null;
  let clauseStart = 0;
  for (let i = 0; i <= body.length; i++) {
    const ch = body.charAt(i);
    if (i < body.length && !CLAUSE_BREAK.test(ch)) continue;
    const clause = body.slice(clauseStart, i);
    let at = clause.indexOf('是');
    while (at !== -1) {
      const before = clause.charAt(at - 1);
      const after = clause.charAt(at + 1);
      const y = clause.slice(at + 1);
      if (
        at >= 1 &&
        before !== '' &&
        !SKIP_BEFORE.includes(before) &&
        after !== '' &&
        !SKIP_AFTER.includes(after) &&
        countHan(y) >= 2
      ) {
        return { sentence, at: clauseStart + at, clauseEnd: i };
      }
      at = clause.indexOf('是', at + 1);
    }
    clauseStart = i + 1;
  }
  return null;
}

/** "X是Y" becomes "X不仅仅是Y，更是一种态度". */
export const notBut: Rule<ZhPlan> = {
  id: 'notBut',
  once: true,
  from: 'full',
  limit(_dose, n) {
    return clamp(n / 2.5, 1, 6);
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
      const rewritten = `${body.slice(0, at)}不仅仅是${body.slice(at + 1, clauseEnd)}，更是${tail}`;
      sentence.body = rewritten + body.slice(clauseEnd);
      samples.push(rewritten);
    }
    return samples;
  },
};
