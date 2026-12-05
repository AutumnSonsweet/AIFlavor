// Draws the images other sites and phones show for the page: the 180px home-screen icon
// and a 1200x630 share card per language. The output is committed under public/.
// Run it again whenever the mark, the name or the tagline changes:
//   node scripts/share-images.ts
// It renders with Playwright's Chromium and the system fonts, so run it on a machine
// with a CJK font installed (Windows, macOS, or Linux with Noto Sans CJK).
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { SHAKER, toSvg } from '../src/ui/mark.ts';
import { EN_STRINGS } from '../src/ui/strings/en.ts';
import type { CardText } from '../src/ui/strings/types.ts';
import { ZH_STRINGS } from '../src/ui/strings/zh.ts';

const OUT = 'public';

const C = {
  bg: '#FBF8F1',
  line: '#EAE2D2',
  text: '#1C1915',
  muted: '#6A6156',
  accent: '#F3D27A',
};

const FONT =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const mark = toSvg(SHAKER.full, 'light');

function page(width: number, height: number, body: string, css: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${C.bg};color:${C.text};font-family:${FONT}}
svg{display:block;width:100%;height:100%}
${css}</style></head><body>${body}</body></html>`;
}

function touchIcon(): string {
  return page(
    180,
    180,
    `<div class="m">${mark}</div>`,
    '.m{position:absolute;left:18px;top:16px;width:144px;height:144px}',
  );
}

function card(lang: 'zh' | 'en', text: CardText): string {
  const css = `
.m{position:absolute;left:96px;top:155px;width:300px;height:300px}
.t{position:absolute;left:460px;right:88px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
h1{margin:0;font-size:${lang === 'zh' ? 104 : 92}px;font-weight:700;line-height:1.1;letter-spacing:${lang === 'zh' ? '0.02em' : '-0.01em'}}
p{margin:28px 0 0;text-wrap:balance;color:${C.muted};font-size:${lang === 'zh' ? 36 : 38}px;line-height:1.4}
.rule{width:120px;height:10px;margin-top:40px;background:${C.accent};border-radius:5px}
.u{position:absolute;left:96px;bottom:44px;color:${C.muted};font-size:24px}
.edge{position:absolute;left:0;right:0;bottom:0;height:14px;background:${C.accent}}`;
  const body = `<div class="m">${mark}</div>
<div class="t" lang="${lang === 'zh' ? 'zh-CN' : 'en'}"><h1>${escapeHtml(text.brand)}</h1><p>${escapeHtml(text.tagline)}</p><div class="rule"></div></div>
<div class="u">${escapeHtml(text.site)}</div><div class="edge"></div>`;
  return page(1200, 630, body, css);
}

const jobs = [
  { file: 'apple-touch-icon.png', width: 180, height: 180, html: touchIcon() },
  { file: 'og-zh.png', width: 1200, height: 630, html: card('zh', ZH_STRINGS.card) },
  { file: 'og-en.png', width: 1200, height: 630, html: card('en', EN_STRINGS.card) },
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const job of jobs) {
    const tab = await browser.newPage({
      viewport: { width: job.width, height: job.height },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    });
    await tab.setContent(job.html);
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: `${OUT}/${job.file}`, type: 'png' });
    await tab.close();
    console.log(`${OUT}/${job.file}  ${job.width}x${job.height}`);
  }
} finally {
  await browser.close();
}
