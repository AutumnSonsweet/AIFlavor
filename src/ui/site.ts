// Constants shared by the pages and by build-time code. No imports, so vite.config.ts
// and scripts/ can load this file directly.

/** Where the two editions live once deployed. */
export const SITE = {
  zh: 'https://autumnsonsweet.github.io/AIFlavor/',
  en: 'https://autumnsonsweet.github.io/AIFlavor/en/',
} as const;

/** Set when a visitor closes the "there's an English version" line on the Chinese page. */
export const EN_HINT_KEY = 'aiflavor.enHint';
