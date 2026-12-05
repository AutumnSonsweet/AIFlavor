import type { Doc, Dose, FrameLine } from './types';

/**
 * Most opening lines one text may carry, thinking aloud aside, and most closing
 * lines, however many spoonfuls it gets. A first seasoning never reaches them;
 * they keep later spoonfuls from stacking up greetings and sign-offs.
 */
const MOST_OPEN: Readonly<Record<Dose, number>> = { light: 2, medium: 3, full: 3 };
const MOST_END: Readonly<Record<Dose, number>> = { light: 2, medium: 4, full: 5 };

/** The rare joke line at the very bottom. It does not count against the closing lines. */
export const EGG_KIND = 'egg';

/** How many more opening and closing lines fit. */
export function room(doc: Doc, dose: Dose): { open: number; end: number } {
  return {
    open: MOST_OPEN[dose] - doc.opens.filter((l) => l.kind !== 'think').length,
    end: MOST_END[dose] - doc.ends.filter((l) => l.kind !== EGG_KIND).length,
  };
}

/** Add closing lines and keep them all in the language's usual order, the joke last. */
export function addEnds(doc: Doc, lines: readonly FrameLine[], order: readonly string[]): void {
  const rank = (kind: string) => {
    const i = order.indexOf(kind);
    return i === -1 ? order.length : i;
  };
  doc.ends = [...doc.ends, ...lines].sort((a, b) => rank(a.kind) - rank(b.kind));
}

/** "好的" in "好的，下面……", "certainly" in "Certainly! Here is…": what a line opens with. */
export function firstWords(line: string): string {
  return (line.split(/[，,！!。.：:？?]/u)[0] ?? '').trim().toLowerCase();
}

/** Opening lines sorted for gluing: in the language's order, the one ending in a colon last. */
export function openOrder(lines: readonly FrameLine[], order: readonly string[]): FrameLine[] {
  const colon = (l: FrameLine) => Number(/[:：]$/u.test(l.text));
  return [...lines]
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .sort((a, b) => colon(a) - colon(b));
}
