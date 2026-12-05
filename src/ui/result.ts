import type { Ingredients } from '../engine/core/label';
import type { FlavorResult } from '../engine/core/types';
import { byId, prefersReducedMotion } from './dom';
import { easeOutCubic, formatScore, noteFor, rawNoteFor } from './meter';
import type { Strings } from './strings/types';

export interface ResultView {
  show(
    result: FlavorResult,
    options: { original: number; from: number; notice: string; ingredients: Ingredients },
  ): void;
  /** Before anything is added: the text's own reading, or null for an empty box. Ignored once there is a result. */
  preview(score: number | null): void;
  setStatus(message: string): void;
  setSharing(busy: boolean): void;
  /** No more spoonfuls: the spoon button goes quiet but keeps its place in the tab order. */
  setFull(full: boolean): void;
  selectOutput(): void;
  reveal(): void;
  shareButton: HTMLButtonElement;
}

export interface ResultHandlers {
  onCopy(): void;
  onSpoon(): void;
  onRetry(): void;
  onShare(): void;
}

const DURATION = 600;

/** Append text, turning **bold** into <strong> but keeping the asterisks visible. */
function appendInline(target: HTMLElement, text: string): void {
  let last = 0;
  for (const m of text.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const at = m.index ?? 0;
    if (at > last) target.append(text.slice(last, at));
    const strong = document.createElement('strong');
    const open = document.createElement('span');
    const close = document.createElement('span');
    open.className = 'md';
    close.className = 'md';
    open.textContent = '**';
    close.textContent = '**';
    strong.append(open, m[1] ?? '', close);
    target.append(strong);
    last = at + m[0].length;
  }
  if (last < text.length) target.append(text.slice(last));
}

/**
 * Show the result the way it will paste: Markdown markers stay visible, since that is
 * what gets copied. Blank-line separated blocks become paragraphs for tighter spacing.
 */
export function renderMarkdown(target: HTMLElement, text: string): void {
  target.replaceChildren();
  for (const block of text.split(/\n{2,}/)) {
    const p = document.createElement('p');
    appendInline(p, block);
    target.append(p);
  }
}

export function mountResult(strings: Strings, handlers: ResultHandlers): ResultView {
  const panel = byId('result', HTMLElement);
  const num = byId('meter-num', HTMLElement);
  const fill = byId('meter-fill', HTMLElement);
  const note = byId('meter-note', HTMLElement);
  const orig = byId('meter-orig', HTMLElement);
  const sr = byId('meter-sr', HTMLElement);
  const output = byId('output', HTMLElement);
  const notice = byId('notice', HTMLElement);
  const status = byId('status', HTMLElement);
  const copy = byId('copy', HTMLButtonElement);
  const spoon = byId('spoon', HTMLButtonElement);
  const retry = byId('retry', HTMLButtonElement);
  const share = byId('share', HTMLButtonElement);
  const label = byId('label', HTMLElement);
  const idleNote = note.textContent ?? '';
  /** Results shown so far, so a slow load never draws an older list over a newer one. */
  let labels = 0;

  copy.addEventListener('click', () => handlers.onCopy());
  spoon.addEventListener('click', () => {
    if (spoon.getAttribute('aria-disabled') !== 'true') handlers.onSpoon();
  });
  retry.addEventListener('click', () => handlers.onRetry());
  share.addEventListener('click', () => handlers.onShare());

  let frame = 0;

  const paint = (value: number) => {
    num.textContent = formatScore(value);
    const pct = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
    fill.style.width = `${pct}%`;
  };

  const animate = (from: number, to: number) => {
    cancelAnimationFrame(frame);
    if (prefersReducedMotion() || from === to) {
      paint(to);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = (now - start) / DURATION;
      if (t >= 1) {
        paint(to);
        return;
      }
      paint(from + (to - from) * easeOutCubic(t));
      frame = requestAnimationFrame(step);
    };
    paint(from);
    frame = requestAnimationFrame(step);
  };

  return {
    shareButton: share,
    show(result, { original, from, notice: message, ingredients }) {
      panel.dataset.state = 'done';
      renderMarkdown(output, result.output);
      // The table sits under the text and its code stays out of the first load.
      const shown = ++labels;
      void import('./label')
        .then((m) => {
          if (shown === labels)
            m.renderLabel(label, ingredients, formatScore(result.score), strings.lang);
        })
        .catch(() => {
          label.hidden = true;
        });
      const line = noteFor(result.score, strings.notes);
      orig.textContent = strings.original(formatScore(original));
      note.textContent = line;
      sr.textContent = strings.meterSr(formatScore(result.score), line);
      notice.textContent = message;
      notice.hidden = message === '';
      status.textContent = '';
      for (const b of [copy, spoon, retry, share]) b.disabled = false;
      animate(from, result.score);
    },
    preview(score) {
      if (panel.dataset.state === 'done') return;
      cancelAnimationFrame(frame);
      paint(score ?? 0);
      panel.dataset.state = score === null ? 'idle' : 'raw';
      orig.textContent = score === null ? '' : strings.raw.tag;
      note.textContent = score === null ? idleNote : rawNoteFor(score, strings.raw);
    },
    setStatus(message) {
      status.textContent = message;
    },
    setFull(full) {
      spoon.setAttribute('aria-disabled', String(full));
    },
    setSharing(busy) {
      share.disabled = busy;
      share.textContent = busy ? strings.sharing : strings.share;
    },
    selectOutput() {
      const selection = document.getSelection();
      if (!selection) return;
      selection.selectAllChildren(output);
    },
    reveal() {
      if (matchMedia('(min-width: 960px)').matches) return;
      // A jump, not a smooth scroll: the meter is the only thing on the page that moves.
      panel.scrollIntoView({ block: 'start' });
    },
  };
}
