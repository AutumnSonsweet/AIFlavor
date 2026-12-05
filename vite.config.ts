import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
// Extensions spelled out: Node loads these files for the config, not Vite.
import { faviconHref, SHAKER, toSvg } from './src/ui/mark.ts';
import { EN_HINT_KEY } from './src/ui/site.ts';

/**
 * Runs before first paint on the Chinese page: browsers that don't ask for Chinese get
 * a one-line pointer to the English edition, until they close it.
 */
const HINT_SCRIPT =
  "<script>(function(){var d=document.documentElement;try{var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''],zh=false;for(var i=0;i<n.length;i++)if(String(n[i]).toLowerCase().indexOf('zh')===0)zh=true;if(!zh&&!localStorage.getItem(" +
  JSON.stringify(EN_HINT_KEY) +
  "))d.classList.add('en-hint-on');}catch(e){}})();</script>";

/** Writes the mark and the favicon into both pages, so they ship as plain HTML. */
function markHtml(): Plugin {
  return {
    name: 'aiflavor-mark',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const zh = !/<html lang="en"/.test(html);
        const head = [
          `<link rel="icon" href="${faviconHref(SHAKER)}" type="image/svg+xml" />`,
          ...(zh ? [HINT_SCRIPT] : []),
        ].join('\n    ');
        return html
          .replace('<!--aif:head-->', head)
          .replace('<!--aif:mark-->', toSvg(SHAKER.full, 'inline'));
      },
    },
  };
}

// Served from https://autumnsonsweet.github.io/AIFlavor/ (Chinese) and /AIFlavor/en/ (English).
export default defineConfig({
  base: '/AIFlavor/',
  appType: 'mpa',
  plugins: [markHtml()],
  build: {
    // iOS Safari 16 and the WeChat webview are the oldest targets we care about.
    target: ['es2020', 'safari16', 'chrome100', 'firefox115', 'edge100'],
    cssTarget: ['safari16', 'chrome100', 'firefox115', 'edge100'],
    rolldownOptions: {
      input: {
        zh: resolve(import.meta.dirname, 'index.html'),
        en: resolve(import.meta.dirname, 'en/index.html'),
      },
    },
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
