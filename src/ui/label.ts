// The nutrition table under the result, as printed on the back of a packet.
// The image draws the same rows.

import type { Ingredients } from '../engine/core/label';
import { LABEL_TEXT } from './strings/label';
import type { LabelText, Lang } from './strings/types';

export const percent = (share: number) => `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;

export interface LabelRow {
  name: string;
  serving: string;
  per: string;
  /** The AI content row, set apart as a nutrition table sets apart energy. */
  lead?: boolean;
}

/** Rows of the table: AI content first, then the text, then what was added. */
export function labelRows(ing: Ingredients, score: string, t: LabelText): LabelRow[] {
  const per = (n: number) => (ing.size > 0 ? ((n * t.per) / ing.size).toFixed(1) : '0');
  const unit = t.table.unit ? ` ${t.table.unit}` : '';
  return [
    { name: t.table.ai, serving: `${score}%`, per: '', lead: true },
    { name: t.own, serving: percent(ing.original), per: '' },
    ...ing.items.map((i) => ({
      name: t.names[i.id] ?? i.id,
      serving: `${i.count}${unit}`,
      per: per(i.count),
    })),
  ];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderLabel(root: HTMLElement, ing: Ingredients, score: string, lang: Lang): void {
  const t = LABEL_TEXT[lang];
  root.hidden = false;
  const table = el('table', 'label-table');
  table.append(el('caption', '', t.table.title));
  const head = el('tr', '');
  for (const text of [t.table.item, t.table.serving, t.table.per]) {
    const th = el('th', '', text);
    th.scope = 'col';
    head.append(th);
  }
  const thead = el('thead', '');
  thead.append(head);
  const body = el('tbody', '');
  for (const row of labelRows(ing, score, t)) {
    const tr = el('tr', row.lead ? 'label-lead' : '');
    const th = el('th', '', row.name);
    th.scope = 'row';
    tr.append(th, el('td', '', row.serving), el('td', '', row.per));
    body.append(tr);
  }
  table.append(thead, body);
  root.replaceChildren(table);
}
