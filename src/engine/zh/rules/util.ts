import type { Sentence } from '../../core/types';
import { FAMILIES, HEDGES, KNOWLEDGE_HEDGE, SCENES, SUMMARY_LEADS } from '../data/styles';
import { countHan } from '../segment';

export { clamp, pickInOrder } from '../../core/util';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const strip = (s: string) => s.replace(/[，,：:]$/u, '');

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
  ]
    .map(strip)
    .concat([
      '然后',
      '接着',
      '但是',
      '但',
      '可是',
      '然而',
      '不过',
      '所以',
      '因此',
      '因而',
      '于是',
      '另外',
      '总之',
      '而且',
      '并且',
      '同时',
      '综上所述',
      '在我看来',
      '从我的角度来看',
      '事实上',
      '本质上',
      '因为',
      '由于',
      '如果',
      '虽然',
      '尽管',
      '只是',
      '还有',
    ])
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join('|')})`,
);

const MAX_POINTS = 60;

/** A sentence said again, trimmed to a sensible length. */
export function restate(body: string): string {
  const points = Array.from(body.trim());
  let text = points.join('');
  if (points.length > MAX_POINTS) {
    const head = points.slice(0, MAX_POINTS).join('');
    const comma = Math.max(head.lastIndexOf('，'), head.lastIndexOf(','));
    text = comma >= 6 ? head.slice(0, comma) : head;
  }
  return text.replace(/[\s，,、；;：:——]+$/u, '');
}

/** Make sure a sentence ends with a terminator before something goes after it. */
export function close(s: Sentence): void {
  if (s.end.trim() === '') s.end = `。${s.end}`;
}

/**
 * The sentence a summary says again: the first (or last) one with some
 * substance, so we never sum up a text with a lone 啊呀.
 */
export function gist(sentences: readonly Sentence[], from: 'first' | 'last'): Sentence | undefined {
  const list = from === 'first' ? sentences : [...sentences].reverse();
  return (
    list.find((s) => countHan(s.orig) >= 8) ??
    [...list].sort((a, b) => countHan(b.orig) - countHan(a.orig))[0]
  );
}
