import { MAX_CHARS } from '../engine/core/doc';
import { type Dose, isDose } from '../engine/core/types';
import type { Sample } from '../samples/types';
import { byId } from './dom';

export interface InputView {
  text(): string;
  dose(): Dose;
  setHint(message: string): void;
  focus(): void;
}

export interface InputHandlers {
  onSubmit(): void;
  /** The text in the box changed: typed, pasted, a sample, or a draft the browser restored. */
  onChange(): void;
  onDoseChange(dose: Dose): void;
}

function countChars(text: string): number {
  let n = 0;
  for (const _ of text.trim()) n++;
  return n;
}

export function mountInput(samplesList: readonly Sample[], handlers: InputHandlers): InputView {
  const source = byId('source', HTMLTextAreaElement);
  const count = byId('count', HTMLElement);
  const hint = byId('hint', HTMLElement);
  const go = byId('go', HTMLButtonElement);
  const samples = byId('samples', HTMLElement);
  const radios = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="dose"]'));

  const updateCount = () => {
    const n = countChars(source.value);
    count.textContent = `${n} / ${MAX_CHARS}`;
    count.classList.toggle('over', n > MAX_CHARS);
  };

  const setHint = (message: string) => {
    hint.textContent = message;
  };

  source.addEventListener('input', () => {
    updateCount();
    if (hint.textContent) setHint('');
    handlers.onChange();
  });

  source.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      handlers.onSubmit();
    }
  });

  samples.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const sample = samplesList.find((s) => s.id === target.dataset.sample);
    if (!sample) return;
    source.value = sample.text;
    updateCount();
    setHint('');
    handlers.onChange();
  });

  for (const radio of radios) {
    radio.addEventListener('change', () => {
      if (radio.checked && isDose(radio.value)) handlers.onDoseChange(radio.value);
    });
  }

  go.addEventListener('click', () => handlers.onSubmit());

  // The browser may restore a previous draft on reload.
  updateCount();
  if (source.value.trim()) queueMicrotask(() => handlers.onChange());

  return {
    text: () => source.value,
    dose: () => {
      const value = radios.find((r) => r.checked)?.value;
      return isDose(value) ? value : 'medium';
    },
    setHint,
    focus: () => source.focus(),
  };
}
