import { prepare } from '../engine/core/doc';
import type { Engine } from '../engine/core/types';
import type { Sample } from '../samples/types';
import { copyText } from './clipboard';
import { mountInput } from './input';
import { mountResult } from './result';
import { type Action, NEW_SESSION, type Session, step } from './session';
import type { ShareView } from './share';
import { EN_HINT_KEY } from './site';
import type { Strings } from './strings/types';

export interface AppConfig {
  engine: Engine;
  strings: Strings;
  samples: readonly Sample[];
}

function mountEnHint(): void {
  const hint = document.getElementById('en-hint');
  if (!hint) return;
  hint.querySelector('button')?.addEventListener('click', () => {
    document.documentElement.classList.remove('en-hint-on');
    // The button that had focus is gone now; keep keyboard users in the page.
    document.getElementById('source')?.focus();
    try {
      localStorage.setItem(EN_HINT_KEY, '1');
    } catch {
      // Private mode: it just comes back next time.
    }
  });
}

export function startApp({ engine, strings, samples }: AppConfig): void {
  mountEnHint();

  let session: Session = NEW_SESSION;
  let rawTimer = 0;

  const input = mountInput(samples, {
    onSubmit: () => run('go'),
    // The meter reads the text as it is until there is a result; a short wait keeps typing smooth.
    onChange: () => {
      clearTimeout(rawTimer);
      rawTimer = window.setTimeout(() => {
        if (session.result) return;
        const text = input.text();
        result.preview(text.trim() ? engine.score(prepare(text).text) : null);
      }, 120);
    },
    onDoseChange: () => {
      if (session.result) run('dose');
    },
  });

  const result = mountResult(strings, {
    onCopy: () => void copyResult(),
    onSpoon: () => run('spoon'),
    onRetry: () => run('retry'),
    onShare: () => void shareResult(),
  });

  /** The image dialog, set up the first time it is needed. */
  let share: ShareView | null = null;

  function run(action: Action): void {
    const text = input.text();
    if (!text.trim()) {
      input.setHint(strings.empty);
      input.focus();
      return;
    }
    input.setHint('');

    const before = session;
    try {
      session = step(engine, before, action, text, input.dose());
    } catch {
      input.setHint(strings.jammed);
      return;
    }
    const next = session.result;
    if (!next) return;

    if (next !== before.result) {
      const notices: string[] = [];
      if (next.truncated) notices.push(strings.truncated);
      if (!engine.detect(text)) notices.push(strings.wrongScript);
      const prepared = prepare(text).text;
      const original = engine.score(prepared);
      result.show(next, {
        original,
        // The number counts up from where it was; a new run of the main button starts from the text's own reading.
        from: action === 'go' || !before.result ? original : before.result.score,
        notice: notices.join(strings.lang === 'en' ? ' ' : ''),
        ingredients: engine.ingredients(prepared, next.output),
      });
      warmCard();
    }
    result.setFull(session.full);
    if (action === 'spoon' && session.full) result.setStatus(strings.tooSalty);
    if (action === 'go') result.reveal();
  }

  // The card's drawing code stays out of the first load. It is fetched with the first result,
  // while the reader reads, so making a card later needs no network; a visitor who only
  // looks around never downloads it.
  let warmed = false;
  function warmCard(): void {
    if (warmed) return;
    warmed = true;
    void Promise.all([import('./card'), import('./share')]).catch(() => {
      warmed = false;
    });
  }

  async function copyResult(): Promise<void> {
    const current = session.result;
    if (!current) return;
    const ok = await copyText(current.output);
    if (ok) {
      result.setStatus(strings.copied);
    } else {
      result.selectOutput();
      result.setStatus(strings.copyFailed);
    }
  }

  async function shareResult(): Promise<void> {
    const current = session.result;
    if (!current) return;
    const original = prepare(session.text).text;
    result.setSharing(true);
    result.setStatus('');
    try {
      const [{ renderCard }, { mountShare }] = await Promise.all([
        import('./card'),
        import('./share'),
      ]);
      share ??= mountShare(strings.shareTipTouch);
      // Let the button repaint before the canvas work starts.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
      const url = renderCard(
        {
          original,
          flavored: current.output,
          score: current.score,
          ingredients: engine.ingredients(original, current.output),
        },
        {
          text: strings.card,
          notes: strings.notes,
          lang: strings.lang,
        },
      );
      share.open(url, result.shareButton);
    } catch {
      result.setStatus(strings.shareFailed);
    } finally {
      result.setSharing(false);
    }
  }

  window.addEventListener('unhandledrejection', () => {
    input.setHint(strings.oops);
  });
}
