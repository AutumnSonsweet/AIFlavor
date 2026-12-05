import { byId, canDownload } from './dom';

/** The dialog that shows the before/after card. */
export interface ShareView {
  open(dataUrl: string, returnFocus: HTMLElement): void;
}

export function mountShare(touchTip: string): ShareView {
  const dialog = byId('share-dialog', HTMLDialogElement);
  const img = byId('share-img', HTMLImageElement);
  const tip = byId('share-tip', HTMLElement);
  const download = byId('share-download', HTMLButtonElement);
  const close = byId('share-close', HTMLButtonElement);
  let returnTo: HTMLElement | null = null;
  let current = '';
  const native = typeof dialog.showModal === 'function';
  // Only a phone needs telling how to save: a desktop has the download button.
  tip.textContent = touchTip;

  const hide = () => {
    if (native && dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      returnTo?.focus();
    }
  };

  dialog.addEventListener('close', () => returnTo?.focus());
  close.addEventListener('click', hide);
  download.addEventListener('click', () => {
    if (!current) return;
    const link = document.createElement('a');
    link.href = current;
    link.download = 'aiflavor.png';
    document.body.append(link);
    link.click();
    link.remove();
  });
  dialog.addEventListener('click', (event) => {
    // A click on the backdrop lands on the dialog element itself.
    if (event.target === dialog) hide();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !native) hide();
  });

  return {
    open(dataUrl, returnFocus) {
      returnTo = returnFocus;
      current = dataUrl;
      img.src = dataUrl;
      const desktop = canDownload();
      download.hidden = !desktop;
      tip.hidden = desktop;
      if (native) dialog.showModal();
      else {
        dialog.classList.add('fallback');
        dialog.setAttribute('open', '');
      }
      close.focus();
    },
  };
}
