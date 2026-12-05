// UI interaction audit for AI 味精 / AI Flavoring.
//
// Drives the built site through both languages, eight viewports and both colour schemes,
// presses every control (samples, doses, the main button, another spoonful up to the limit,
// try again, copy, share, the language link, the English hint) and measures the layout after
// each result: page overflow, boxes that overflow or clip their text, overlapping boxes, the
// button bar that sticks to the bottom of a long result, sane meter readings, visible focus
// rings, overlays that really close, console errors.
//
//   node scripts/ui-audit.mjs [--base http://localhost:5173/AIFlavor/]
//                             [--out test-results/ui-audit] [--quick]
//
// It does not build or start a server: serve dist/ first (npm run preview). Writes
// <out>/report.json, <out>/index.html (a contact sheet) and the screenshots. Exits 1 when
// any check fails; warnings ("suspicious") do not change the exit code.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, devices } from '@playwright/test';

const { values: args } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:5173/AIFlavor/' },
    out: { type: 'string', default: 'test-results/ui-audit' },
    quick: { type: 'boolean', default: false },
  },
});

const BASE = args.base.endsWith('/') ? args.base : `${args.base}/`;
const OUT = resolve(args.out);
const QUICK = args.quick;

const ALL_VIEWPORTS = [
  { w: 1280, h: 720 },
  { w: 1366, h: 768 },
  { w: 1440, h: 900 },
  { w: 1536, h: 864 },
  { w: 1920, h: 1080 },
  { w: 2560, h: 1440 },
  { w: 390, h: 844, mobile: true, dpr: 3 },
  { w: 360, h: 740, mobile: true, dpr: 2 },
].map((v) => ({ ...v, name: `${v.w}x${v.h}` }));

const VIEWPORTS = QUICK
  ? ALL_VIEWPORTS.filter((v) => v.name === '1440x900' || v.name === '390x844')
  : ALL_VIEWPORTS;
const THEMES = QUICK ? ['light'] : ['light', 'dark'];
const DOSES = ['light', 'medium', 'full'];
/** SPOON_LIMIT in src/engine/core/spoon.ts. */
const SPOON_LIMIT = 3;
/** The long input and the long token get screenshots at these sizes only. */
const LONG_SHOTS = new Set(['390x844', '1440x900']);
const MOBILE_UA = devices['Pixel 7'].userAgent;
const HINT_KEY = 'aiflavor.enHint';

const LANGS = {
  zh: {
    path: '',
    locale: 'zh-CN',
    htmlLang: 'zh-CN',
    other: 'en',
    copied: '复制好了，去粘贴吧。',
    tooSalty: '再加就齁了。',
    words: /\p{Script=Han}/gu,
    truncated: '太长了，只腌了前 5000 字。',
    share: '生成对比图',
    orig: /^原文 \d{1,2}\.\d%$/,
    tipTouch: /长按图片保存/,
    token: (url) => `上周存了一个链接，一直没顾上看：${url}，等有空了再说。`,
  },
  en: {
    path: 'en/',
    locale: 'en-US',
    htmlLang: 'en',
    other: 'zh',
    copied: 'Copied. Go paste it somewhere.',
    tooSalty: "Any more and it's all you'll taste.",
    words: /[a-z']+/g,
    truncated: 'That was long. Only the first 5,000 characters got seasoned.',
    share: 'Make an image',
    orig: /^Before \d{1,2}\.\d%$/,
    tipTouch: /Press and hold/,
    token: (url) => `I saved this link last week and never got around to it: ${url} Maybe later.`,
  },
};

/** 300 characters, no spaces and nothing a line breaker would normally split on. */
const LONG_URL = (() => {
  const head = 'https://example.com/share?token=';
  const alphabet = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
  let tail = '';
  for (let i = 0; head.length + tail.length < 300; i++) tail += alphabet[(i * 7) % alphabet.length];
  return head + tail;
})();

// ---------------------------------------------------------------------------------------
// Recording

const checks = [];
const shots = [];
const pageProblems = [];
const printed = new Map();

function where(at) {
  return [at.lang, at.viewport, at.theme, at.step, at.sample, at.dose].filter(Boolean).join(' ');
}

function brief(data) {
  if (data === undefined) return '';
  const text = JSON.stringify(data);
  return text.length > 220 ? `${text.slice(0, 220)}…` : text;
}

function rec(at, name, ok, { selector = '', severity = 'error', data } = {}) {
  const check = {
    name,
    selector,
    ok: Boolean(ok),
    severity,
    lang: at.lang,
    viewport: at.viewport,
    theme: at.theme,
    step: at.step ?? '',
    sample: at.sample ?? '',
    dose: at.dose ?? '',
  };
  if (!check.ok && data !== undefined) check.data = data;
  checks.push(check);
  if (!check.ok) {
    const key = `${severity}|${name}|${selector}`;
    const seen = printed.get(key) ?? 0;
    printed.set(key, seen + 1);
    if (seen === 0) {
      const tag = severity === 'error' ? 'FAIL' : 'warn';
      console.log(`    ${tag} ${name} ${selector} [${where(at)}] ${brief(data)}`);
    }
  }
  return check.ok;
}

// ---------------------------------------------------------------------------------------
// In-page probes. These run in the browser, so they must not use anything from this file.

/** Measure the layout and return a list of {name, selector, ok, severity, data}. */
function layoutProbe({ phase, origPattern }) {
  const out = [];
  const add = (name, selector, ok, data, severity = 'error') => {
    out.push({ name, selector, ok, data: ok ? undefined : data, severity });
  };
  const r1 = (n) => Math.round(n * 10) / 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const describe = (el) => {
    if (el?.nodeType !== 1) return String(el);
    const tag = el.tagName.toLowerCase();
    let s = el.id ? `${tag}#${el.id}` : tag + [...el.classList].map((c) => `.${c}`).join('');
    if (el.dataset?.sample) s += `[data-sample="${el.dataset.sample}"]`;
    if (tag === 'input' && el.type === 'radio') s += `[value="${el.value}"]`;
    if (tag === 'span' && el.parentElement?.classList.contains('seg-item')) {
      s = `.seg-item:has([value="${el.parentElement.querySelector('input')?.value}"]) span`;
    }
    if (['button', 'a', 'span', 'label', 'legend', 'h1', 'h2'].includes(tag)) {
      const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
      if (text) s += ` "${text}"`;
    }
    return s;
  };
  const shown = (el) => {
    if (!el.isConnected || el.closest('.visually-hidden')) return false;
    if (!el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const q = (sel) => [...document.querySelectorAll(sel)].filter(shown);
  const rect = (el) => el.getBoundingClientRect();
  const fmt = (r) => ({
    left: r1(r.left),
    top: r1(r.top),
    right: r1(r.right),
    bottom: r1(r.bottom),
    width: r1(r.right - r.left),
    height: r1(r.bottom - r.top),
  });
  const textRect = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rects.length) return null;
    return {
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  };

  // Containers whose content should wrap: nothing may stick out sideways.
  const WRAP = [
    '.en-hint',
    '.en-hint p',
    '.site-head',
    '.brand',
    '.tagline',
    '.panel-input',
    '.field-head',
    '#source',
    '.samples',
    '.controls',
    '.dose',
    '.seg',
    '#hint',
    '#result',
    '.meter',
    '.meter-head',
    '.meter-value',
    '#meter-note',
    '.output-wrap',
    '#output',
    '#output p',
    '#notice',
    '.actions',
    '#status',
    '.site-foot',
    '.share-inner',
    '.share-frame',
    '#share-tip',
    '.share-actions',
  ];
  // [child, ancestor it must stay inside, tolerance px].
  const CONTAIN = [
    ['.en-hint p', '.en-hint'],
    ['.en-hint-close', '.en-hint'],
    ['.brand', '.site-head'],
    ['#lang-switch', '.site-head'],
    ['.tagline', '.site-head'],
    ['#source', '.panel-input'],
    ['#count', '.field-head'],
    // .sample has margin: 0 -3px on purpose, so its box may poke 3px past the text column.
    ['.sample', '.samples', 3.5],
    ['.dose', '.controls'],
    ['#go', '.controls'],
    ['.seg-item', '.seg'],
    ['.seg-item span', '.seg-item'],
    ['.meter-head', '.meter'],
    ['.meter-value', '.meter'],
    ['#meter-num', '.meter-value'],
    ['.meter-pct', '.meter-value'],
    ['#meter-note', '.meter'],
    ['.meter-bar', '.meter'],
    ['#output', '.output-wrap'],
    ['.actions .btn', '.actions'],
    ['.actions', '#result'],
    ['#notice', '#result'],
    ['.share-frame', '.share-inner'],
    ['#share-img', '.share-frame'],
    ['.share-actions', '.share-inner'],
    ['.share-actions .btn', '.share-actions'],
    ['.share-inner', 'viewport'],
    ['#share-close', 'viewport'],
    ['.panel-input', 'viewport-x'],
    ['#result', 'viewport-x'],
    ['.site-head', 'viewport-x'],
    ['.site-foot', 'viewport-x'],
    ['.en-hint', 'viewport-x'],
  ];
  // Text that must stay inside its own box (measured with a Range, so centred overflow
  // that scrollWidth cannot see still counts).
  const TEXT = [
    '.btn',
    '.seg-item span',
    '.sample',
    '#meter-num',
    '.meter-pct',
    '#meter-label',
    '#meter-orig',
    '#meter-note',
    '.field-label',
    '#count',
    '.brand-name',
    '.tagline',
    '#lang-switch',
    '#hint',
    '#notice',
    '#status',
    '.en-hint p',
    '.en-hint-close',
    '.share-title',
    '#share-tip',
  ];
  // Boxes whose scroll size must not exceed their client size.
  const BOX = [
    '.btn',
    '.seg-item',
    '.seg-item span',
    '.sample',
    '.meter-value',
    '#meter-num',
    '.meter-pct',
    '#meter-orig',
    '#count',
    'legend.field-label',
    '.brand-name',
    '.en-hint-close',
    '.share-title',
  ];
  const PAIRS = [
    ['.en-hint', '.site-head'],
    ['.en-hint p', '.en-hint-close'],
    ['.brand', '#lang-switch'],
    ['.tagline', '#lang-switch'],
    ['.tagline', '.brand'],
    ['.site-head', '.panel-input'],
    ['.site-head', '#result'],
    ['.panel-input', '#result'],
    ['.site-foot', '.panel-input'],
    ['.site-foot', '#result'],
    ['label[for="source"]', '#count'],
    ['#source', '.samples'],
    ['.samples', '.controls'],
    ['.dose', '#go'],
    ['.controls', '#hint'],
    ['#meter-num', '#meter-label'],
    ['#meter-num', '#meter-orig'],
    ['#meter-label', '#meter-orig'],
    ['.meter-value', '.meter-head'],
    ['.meter-value', '#meter-note'],
    ['.meter-head', '#meter-note'],
    ['.meter-value', '.meter-bar'],
    ['.meter', '.output-wrap'],
    ['.meter', '.actions'],
    ['.output-wrap', '#notice'],
    ['.output-wrap', '.actions'],
    ['#notice', '.actions'],
    ['.output-wrap', '#label'],
    ['#notice', '#label'],
    ['#label', '.actions'],
    ['.actions', '#status'],
    ['.share-title', '.share-frame'],
    ['.share-frame', '#share-tip'],
    ['#share-tip', '.share-actions'],
  ];
  // Siblings that must not overlap one another.
  const GROUPS = ['.seg-item', '.sample', '.actions .btn', '.share-actions .btn'];

  // 1. The page itself.
  const root = document.documentElement;
  const scrollW = Math.max(root.scrollWidth, document.body.scrollWidth);
  let offenders;
  if (scrollW > vw + 1) {
    const wide = [...document.querySelectorAll('body *')]
      .filter(shown)
      .filter((el) => rect(el).right + window.scrollX > vw + 1);
    const set = new Set(wide);
    offenders = wide
      .filter((el) => ![...el.children].some((c) => set.has(c)))
      .slice(0, 6)
      .map((el) => ({ el: describe(el), right: r1(rect(el).right + window.scrollX) }));
  }
  add('page-overflow-x', 'html', scrollW <= vw + 1, {
    scrollWidth: scrollW,
    innerWidth: vw,
    over: scrollW - vw,
    offenders,
  });

  // 2. Wrapping containers.
  for (const sel of WRAP) {
    const els = q(sel).filter((el) => el.clientWidth > 0);
    if (!els.length) continue;
    let worst = null;
    const every = [];
    for (const el of els) {
      const over = el.scrollWidth - el.clientWidth;
      if (over > 1) {
        every.push({ el: describe(el), over });
        if (!worst || over > worst.over) {
          worst = {
            el: describe(el),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            over,
          };
        }
      }
    }
    add('wrap-overflow', sel, !worst, { ...worst, every: every.slice(0, 8), of: els.length });
  }

  // 3. Children inside their containers.
  for (const [sel, parentSel, tol = 1] of CONTAIN) {
    const els = q(sel);
    if (!els.length) continue;
    let worst = null;
    let checked = 0;
    const every = [];
    for (const el of els) {
      let p;
      if (parentSel.startsWith('viewport')) p = { left: 0, top: 0, right: vw, bottom: vh };
      else {
        const pe = el.parentElement?.closest(parentSel);
        if (!pe || !shown(pe)) continue;
        p = rect(pe);
      }
      checked++;
      const r = rect(el);
      const sides = {
        left: p.left - r.left,
        right: r.right - p.right,
        top: parentSel === 'viewport-x' ? 0 : p.top - r.top,
        bottom: parentSel === 'viewport-x' ? 0 : r.bottom - p.bottom,
      };
      const [side, over] = Object.entries(sides).sort((a, b) => b[1] - a[1])[0];
      if (over > tol) every.push({ el: describe(el), side, over: r1(over) });
      if (over > tol && (!worst || over > worst.over)) {
        worst = { el: describe(el), side, over: r1(over), box: fmt(r), parent: fmt(p) };
      }
    }
    if (checked) {
      add('contained', `${sel} in ${parentSel}`, !worst, { ...worst, every: every.slice(0, 8) });
    }
  }

  // 4. Text inside its own box.
  for (const sel of TEXT) {
    const els = q(sel);
    if (!els.length) continue;
    let worst = null;
    let cramped = null;
    const every = [];
    const everyCramped = [];
    for (const el of els) {
      const t = textRect(el);
      if (!t) continue;
      const r = rect(el);
      const over = Math.max(r.left - t.left, t.right - r.right);
      if (over > 1) every.push({ el: describe(el), over: r1(over) });
      if (over > 1 && (!worst || over > worst.over)) {
        worst = { el: describe(el), over: r1(over), box: fmt(r), text: fmt(t) };
      }
      const cs = getComputedStyle(el);
      const padL = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      const padR = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
      const intoPad = Math.max(r.left + padL - t.left, t.right - (r.right - padR));
      if (intoPad > 1) everyCramped.push({ el: describe(el), over: r1(intoPad) });
      if (intoPad > 1 && (!cramped || intoPad > cramped.over)) {
        cramped = { el: describe(el), over: r1(intoPad), padL, padR, box: fmt(r), text: fmt(t) };
      }
    }
    add('text-overflow', sel, !worst, { ...worst, every: every.slice(0, 8) });
    if (!worst) {
      add(
        'text-in-padding',
        sel,
        !cramped,
        { ...cramped, every: everyCramped.slice(0, 8) },
        'warn',
      );
    }
  }

  // 5. Scroll size within client size.
  for (const sel of BOX) {
    const els = q(sel).filter((el) => el.clientWidth > 0 || el.clientHeight > 0);
    if (!els.length) continue;
    // Sideways is always a fault. Downwards it is a fault when the box clips; with overflow
    // visible it only means the font's ascent + descent is taller than the line-height.
    let worstX = null;
    let worstY = null;
    let worstLine = null;
    const everyX = [];
    for (const el of els) {
      const cs = getComputedStyle(el);
      const overX = el.scrollWidth - el.clientWidth;
      const overY = el.scrollHeight - el.clientHeight;
      const facts = {
        el: describe(el),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        overflow: `${cs.overflowX}/${cs.overflowY}`,
        fontSize: cs.fontSize,
        lineHeight: cs.lineHeight,
      };
      if (overX > 1) everyX.push({ el: facts.el, over: overX });
      if (overX > 1 && (!worstX || overX > worstX.over)) worstX = { ...facts, over: overX };
      if (overY > 1 && cs.overflowY !== 'visible' && (!worstY || overY > worstY.over)) {
        worstY = { ...facts, over: overY };
      }
      if (overY > 1 && cs.overflowY === 'visible' && (!worstLine || overY > worstLine.over)) {
        worstLine = { ...facts, over: overY };
      }
    }
    add('box-overflow-x', sel, !worstX, { ...worstX, every: everyX.slice(0, 8) });
    add('box-overflow-y', sel, !worstY, worstY);
    add('line-box-overflow-y', sel, !worstLine, worstLine, 'warn');
  }

  // 6. Cut by an ancestor with overflow other than visible.
  const CLIP = [
    ...new Set([...TEXT, ...BOX, 'a[href]', 'button', 'textarea', 'input', '#share-img']),
  ];
  for (const sel of CLIP) {
    const els = q(sel).filter((el) => !el.closest('.meter-bar'));
    if (!els.length) continue;
    let worst = null;
    for (const el of els) {
      const own = rect(el);
      const t = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? null : textRect(el);
      const r = t
        ? {
            left: Math.min(own.left, t.left),
            right: Math.max(own.right, t.right),
            top: own.top,
            bottom: own.bottom,
          }
        : own;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const ar = rect(a);
        const left = ar.left + a.clientLeft;
        const top = ar.top + a.clientTop;
        const cut = Math.max(
          left - r.left,
          r.right - (left + a.clientWidth),
          top - r.top,
          r.bottom - (top + a.clientHeight),
        );
        if (cut > 1 && (!worst || cut > worst.cut)) {
          worst = {
            el: describe(el),
            by: describe(a),
            overflow: `${cs.overflowX}/${cs.overflowY}`,
            cut: r1(cut),
            box: fmt(r),
          };
        }
      }
    }
    add('clipped-by-ancestor', sel, !worst, worst);
  }

  // 7. Overlaps.
  const overlap = (a, b) => {
    const ra = rect(a);
    const rb = rect(b);
    const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ix <= 1 || iy <= 1) return null;
    return { a: describe(a), b: describe(b), ix: r1(ix), iy: r1(iy), boxA: fmt(ra), boxB: fmt(rb) };
  };
  // While a long result runs past the bottom of the screen, the button bar sticks there,
  // over the text that is still to come: that overlap is the point. Scrolled to the end,
  // the bar sits under the text and the pairs are checked as usual.
  const bar = document.querySelector('.actions');
  const body = document.querySelector('.result-body');
  const stuck = Boolean(bar && body && shown(bar) && rect(body).bottom > vh + 1);
  const UNDER_BAR = new Set(['.output-wrap | .actions', '#notice | .actions', '#label | .actions']);
  if (phase === 'result' && bar && body && shown(bar)) {
    const rb = rect(body);
    const ra = rect(bar);
    // Whenever enough of the result is on screen to hold the buttons, they are on it.
    if (rb.top + ra.height <= vh && rb.bottom - ra.height >= 0) {
      add('actions-in-view', '.actions', ra.top >= -1 && ra.bottom <= vh + 1, {
        bar: fmt(ra),
        body: fmt(rb),
        viewportHeight: vh,
      });
    }
    if (stuck) {
      add('actions-stuck-to-bottom', '.actions', Math.abs(ra.bottom - vh) <= 1, {
        bar: fmt(ra),
        viewportHeight: vh,
      });
      const bg = getComputedStyle(bar).backgroundColor;
      add('actions-opaque', '.actions', /^rgb\(/.test(bg), { background: bg });
    }
  }
  for (const [sa, sb] of PAIRS) {
    if (stuck && UNDER_BAR.has(`${sa} | ${sb}`)) continue;
    const A = q(sa);
    const B = q(sb);
    if (!A.length || !B.length) continue;
    let hit = null;
    for (const a of A) {
      for (const b of B) {
        if (a === b || a.contains(b) || b.contains(a)) continue;
        hit ??= overlap(a, b);
      }
    }
    add('overlap', `${sa} | ${sb}`, !hit, hit);
  }
  for (const sel of GROUPS) {
    const els = q(sel);
    if (els.length < 2) continue;
    let hit = null;
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) hit ??= overlap(els[i], els[j]);
    }
    add('overlap', `${sel} (siblings)`, !hit, hit);
  }

  // 8. Readings and visible text.
  // biome-ignore lint/performance/useDomNodeTextContent: only text that is actually rendered counts.
  const visible = document.body.innerText;
  const bad = visible.match(/NaN|undefined|\[object |Infinity/g);
  add('no-bad-text', 'body', !bad, bad && { found: [...new Set(bad)] });
  const byId = (id) => document.getElementById(id);
  const hint = byId('hint').textContent;
  add('no-error-hint', '#hint', hint === '', { text: hint });
  if (phase === 'result') {
    const num = byId('meter-num').textContent;
    const value = Number(num);
    add('sane-meter-num', '#meter-num', /^\d{1,2}\.\d$/.test(num) && value <= 99.9, {
      text: num,
    });
    const orig = byId('meter-orig').textContent;
    add('sane-meter-orig', '#meter-orig', new RegExp(origPattern).test(orig), { text: orig });
    const note = byId('meter-note').textContent.trim();
    add('sane-meter-note', '#meter-note', note.length > 0, { text: note });
    const fill = byId('meter-fill').style.width;
    const pct = parseFloat(fill);
    add(
      'meter-consistent',
      '#meter-fill',
      Number.isFinite(pct) &&
        pct >= 0 &&
        pct <= 100 &&
        Math.abs(Math.min(pct, 99.9) - value) <= 0.1,
      { fill, num },
    );
    add('result-state', '#result', byId('result').dataset.state === 'done', {
      state: byId('result').dataset.state,
    });
    const output = byId('output');
    add(
      'output-nonempty',
      '#output',
      output.textContent.trim().length > 0 && !output.querySelector('.output-empty'),
      { text: output.textContent.slice(0, 60) },
    );
    // At the limit 再来一勺 is aria-disabled, not disabled, so it keeps its focus.
    const disabled = ['spoon', 'retry', 'copy', 'share'].filter((id) => byId(id).disabled);
    add('actions-enabled', '.actions .btn', disabled.length === 0, { disabled });
  }
  if (phase === 'idle' && shown(byId('meter-num'))) {
    add('idle-meter', '#meter-num', byId('meter-num').textContent === '0.0', {
      text: byId('meter-num').textContent,
    });
  }
  return out;
}

/** 'expected': keys of everything Tab should reach. 'current': facts about the focused element. */
function focusProbe(mode) {
  const describe = (el) => {
    if (el?.nodeType !== 1) return String(el);
    const tag = el.tagName.toLowerCase();
    let s = el.id ? `${tag}#${el.id}` : tag + [...el.classList].map((c) => `.${c}`).join('');
    if (el.dataset?.sample) s += `[data-sample="${el.dataset.sample}"]`;
    if (tag === 'input' && el.type === 'radio') s += `[value="${el.value}"]`;
    if (tag === 'a' && !el.id) s += `[href="${el.getAttribute('href')}"]`;
    return s;
  };
  const FOCUSABLE = 'a[href], button, input, textarea, select, [tabindex]';
  const key = (el) => `${describe(el)}@${[...document.querySelectorAll(FOCUSABLE)].indexOf(el)}`;

  if (mode === 'expected') {
    const els = [...document.querySelectorAll(FOCUSABLE)].filter((el) => {
      if (el.disabled || el.getAttribute('tabindex') === '-1') return false;
      if (el.closest('[inert], .visually-hidden')) return false;
      const dialog = el.closest('dialog');
      if (dialog && !dialog.open) return false;
      if (!el.checkVisibility({ visibilityProperty: true })) return false;
      if (el.type === 'radio') {
        const group = [...document.querySelectorAll(`input[name="${el.name}"]`)];
        const checked = group.find((r) => r.checked) ?? group[0];
        return el === checked;
      }
      return true;
    });
    return els.map(key);
  }

  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { none: true };
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const backdrop = (start) => {
    for (let a = start; a; a = a.parentElement) {
      const c = parse(getComputedStyle(a).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return matchMedia('(prefers-color-scheme: dark)').matches
      ? { r: 22, g: 21, b: 20, a: 1 }
      : { r: 255, g: 255, b: 255, a: 1 };
  };

  const hiddenInput = el.tagName === 'INPUT' && Number(getComputedStyle(el).opacity) === 0;
  const candidates = [el];
  if (hiddenInput) {
    if (el.nextElementSibling) candidates.push(el.nextElementSibling);
    const label = el.closest('label');
    if (label) candidates.push(label);
  }
  let indicator = null;
  for (const c of candidates) {
    const cs = getComputedStyle(c);
    const width = parseFloat(cs.outlineWidth) || 0;
    const color = parse(cs.outlineColor);
    const outline = cs.outlineStyle !== 'none' && width > 0 && (!color || color.a > 0);
    const shadow = Boolean(cs.boxShadow) && cs.boxShadow !== 'none';
    if (outline || shadow) {
      indicator = {
        on: describe(c),
        via: outline ? 'outline' : 'box-shadow',
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        offset: parseFloat(cs.outlineOffset) || 0,
        width,
        boxShadow: cs.boxShadow,
      };
      if (outline && color) {
        const behind = backdrop(indicator.offset > 0 ? c.parentElement : c);
        const [hi, lo] = [lum(color), lum(behind)].sort((a, b) => b - a);
        indicator.contrast = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
      }
      break;
    }
  }
  const shownEl = hiddenInput ? (el.nextElementSibling ?? el) : el;
  const r = shownEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const inView = r.top >= -1 && r.left >= -1 && r.bottom <= vh + 1 && r.right <= vw + 1;
  const ring = indicator?.via === 'outline' ? indicator.width + Math.max(0, indicator.offset) : 0;
  const ringInView =
    r.top - ring >= -0.5 &&
    r.left - ring >= -0.5 &&
    r.bottom + ring <= vh + 0.5 &&
    r.right + ring <= vw + 0.5;
  // A link that wraps has a bounding box whose centre can fall between its two line boxes.
  const first = shownEl.getClientRects()[0] ?? r;
  const cx = Math.min(vw - 1, Math.max(0, (first.left + first.right) / 2));
  const cy = Math.min(vh - 1, Math.max(0, (first.top + first.bottom) / 2));
  const hit = document.elementFromPoint(cx, cy);
  const label = el.closest('label');
  const unobscured = Boolean(hit && (hit === el || el.contains(hit) || label?.contains(hit)));
  const round = (n) => Math.round(n * 10) / 10;
  return {
    key: key(el),
    desc: describe(el),
    focusVisible: el.matches(':focus-visible'),
    indicator,
    rect: {
      left: round(r.left),
      top: round(r.top),
      right: round(r.right),
      bottom: round(r.bottom),
    },
    viewport: { width: vw, height: vh },
    inView,
    ringInView,
    unobscured,
    hit: describe(hit),
    inDialog: Boolean(el.closest('dialog[open]')),
  };
}

// ---------------------------------------------------------------------------------------
// Steps

async function audit(page, at, phase) {
  const results = await page.evaluate(layoutProbe, {
    phase,
    origPattern: LANGS[at.lang].orig.source,
  });
  for (const r of results) {
    rec(at, r.name, r.ok, { selector: r.selector, severity: r.severity, data: r.data });
  }
}

/** Wait for the meter's count-up (600ms) to finish. */
async function settle(page) {
  await page.waitForTimeout(600);
  const num = page.locator('#meter-num');
  let prev = await num.textContent();
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(60);
    const cur = await num.textContent();
    if (cur === prev) return;
    prev = cur;
  }
}

async function pickDose(page, dose) {
  await page.locator(`.seg-item:has(input[value="${dose}"])`).click();
  return page.locator(`input[name="dose"][value="${dose}"]`).isChecked();
}

async function season(page, at, { sample, text, dose }) {
  if (sample) await page.locator(`#samples .sample[data-sample="${sample}"]`).click();
  if (text !== undefined) await page.locator('#source').fill(text);
  rec(at, 'dose-checked', await pickDose(page, dose), { selector: `input[value="${dose}"]` });
  await page.locator('#go').click();
  await settle(page);
}

function recordFocus(at, f) {
  const selector = f.desc;
  rec(at, 'focus-indicator', Boolean(f.indicator), { selector, data: f });
  if (f.indicator?.contrast !== undefined) {
    rec(at, 'focus-ring-contrast', f.indicator.contrast >= 3, {
      selector,
      severity: 'warn',
      data: { contrast: f.indicator.contrast, outline: f.indicator.outline },
    });
  }
  rec(at, 'focus-in-viewport', f.inView, {
    selector,
    data: { rect: f.rect, viewport: f.viewport },
  });
  if (f.inView) {
    rec(at, 'focus-ring-in-viewport', f.ringInView, {
      selector,
      severity: 'warn',
      data: { rect: f.rect, ring: f.indicator, viewport: f.viewport },
    });
  }
  rec(at, 'focus-unobscured', f.unobscured, { selector, data: { hit: f.hit, rect: f.rect } });
}

/** Tab from the top of the document through every stop once. */
async function focusPass(page, at) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const body = document.body;
    body.setAttribute('tabindex', '-1');
    body.focus({ preventScroll: true });
    body.removeAttribute('tabindex');
  });
  const expected = await page.evaluate(focusProbe, 'expected');
  const seen = new Set();
  const order = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(focusProbe, 'current');
    if (f.none) {
      if (seen.size) break;
      continue;
    }
    if (seen.has(f.key)) break;
    seen.add(f.key);
    order.push(f.desc);
    recordFocus(at, f);
  }
  const missing = expected.filter((k) => !seen.has(k));
  rec(at, 'focus-reach', missing.length === 0, {
    selector: 'Tab order',
    data: { missing, order },
  });
  return order;
}

/** Inside an open modal: focus has to stay in the dialog. */
async function dialogFocusPass(page, at) {
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(focusProbe, 'current');
    if (f.none) continue;
    rec(at, 'focus-trapped', f.inDialog, { selector: f.desc, data: { focused: f.desc } });
    if (seen.has(f.key)) continue;
    seen.add(f.key);
    recordFocus(at, f);
  }
}

/**
 * State after a close. The page hands focus back from the dialog's close event, a task after
 * close() itself, so give it up to a second before calling focus lost.
 */
const dialogState = async (page) => {
  await page
    .waitForFunction(() => document.activeElement?.id === 'share', null, { timeout: 1000 })
    .catch(() => {});
  return page.evaluate(() => {
    const d = document.getElementById('share-dialog');
    const hit = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    return {
      open: d.open,
      visible: d.checkVisibility(),
      modal: Boolean(document.querySelector('dialog:modal')),
      centreHitsDialog: Boolean(hit && d.contains(hit)),
      active: document.activeElement?.id || document.activeElement?.tagName,
      shareText: document.getElementById('share').textContent,
      shareDisabled: document.getElementById('share').disabled,
    };
  });
};

async function waitDialog(page, open) {
  return page
    .waitForFunction((want) => document.getElementById('share-dialog').open === want, open, {
      timeout: 8000,
    })
    .then(
      () => true,
      () => false,
    );
}

function checkClosed(at, how, state, L) {
  rec(at, `share-close-${how}`, !state.open && !state.visible && !state.modal, {
    selector: '#share-dialog',
    data: state,
  });
  rec(at, 'share-closed-uncovers-page', !state.centreHitsDialog, {
    selector: '#share-dialog',
    data: state,
  });
  rec(at, `share-focus-return-${how}`, state.active === 'share', {
    selector: '#share',
    data: { active: state.active },
  });
  rec(at, 'share-button-restored', state.shareText === L.share && !state.shareDisabled, {
    selector: '#share',
    data: { text: state.shareText, disabled: state.shareDisabled },
  });
}

async function shot(page, at, kind, options) {
  const file = `${at.lang}-${at.viewport}-${at.theme}-${kind}.png`;
  await page.screenshot({ path: join(OUT, file), animations: 'disabled', ...options });
  shots.push({ file, lang: at.lang, viewport: at.viewport, theme: at.theme, kind });
}

function contextOptions(vp, theme, locale) {
  const options = {
    viewport: { width: vp.w, height: vp.h },
    colorScheme: theme,
    locale,
    reducedMotion: 'no-preference',
    permissions: ['clipboard-read', 'clipboard-write'],
    deviceScaleFactor: vp.dpr ?? 1,
  };
  if (vp.mobile) Object.assign(options, { isMobile: true, hasTouch: true, userAgent: MOBILE_UA });
  return options;
}

function watch(page, state) {
  const list = [];
  const push = (type, text) => {
    const entry = { type, text, step: state.step, url: page.url() };
    list.push(entry);
    pageProblems.push({ ...state.at, ...entry });
  };
  page.on('console', (m) => {
    if (m.type() === 'error') push('console', m.text());
  });
  page.on('pageerror', (e) => push('pageerror', e.message));
  page.on('requestfailed', (r) => push('requestfailed', `${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    if (r.status() >= 400) push('http', `${r.status()} ${r.url()}`);
  });
  return list;
}

/** Is the main button on the first screen, before any scrolling? A warning, not a fault. */
async function goOnFirstScreen(page, at, vp) {
  const go = await page.locator('#go').boundingBox();
  const scrollY = await page.evaluate(() => window.scrollY);
  rec(at, 'go-on-first-screen', go && go.y >= 0 && go.y + go.height <= vp.h, {
    selector: '#go',
    severity: 'warn',
    data: { box: go, viewportHeight: vp.h, scrollY },
  });
}

const sampleTexts = { zh: {}, en: {} };

function longInput(lang) {
  const texts = Object.values(sampleTexts[lang]);
  let text = '';
  for (let i = 0; [...text].length <= 5000; i++) {
    text += (text ? '\n\n' : '') + texts[i % texts.length];
  }
  return text;
}

const norm = (s) => (s ?? '').replace(/\s+/g, '');

async function mainFlow(browser, lang, vp, theme) {
  const L = LANGS[lang];
  const base = { lang, viewport: vp.name, theme };
  const state = { at: base, step: 'load' };
  const context = await browser.newContext(contextOptions(vp, theme, L.locale));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const problems = watch(page, state);
  const step = (name, extra = {}) => {
    state.step = name;
    return { ...base, step: name, ...extra };
  };

  try {
    await page.goto(new URL(L.path, BASE).href);
    let at = step('idle');
    if (lang === 'zh') {
      rec(at, 'hint-absent-for-chinese-browser', !(await page.locator('#en-hint').isVisible()), {
        selector: '#en-hint',
      });
    }
    await audit(page, at, 'idle');
    await goOnFirstScreen(page, at, vp);

    // Every sample at every dose.
    const samples = await page.$$eval('#samples .sample', (bs) => bs.map((b) => b.dataset.sample));
    for (const sample of samples) {
      for (const dose of DOSES) {
        at = step('sample', { sample, dose });
        await season(page, at, { sample, dose });
        sampleTexts[lang][sample] ??= await page.locator('#source').inputValue();
        await audit(page, at, 'result');
      }
    }

    // The longest sample at the full dose: watch the meter count up, then screenshot.
    const longest = samples.reduce((a, b) =>
      [...sampleTexts[lang][b]].length > [...sampleTexts[lang][a]].length ? b : a,
    );
    at = step('longest-full', { sample: longest, dose: 'full' });
    await page.locator(`#samples .sample[data-sample="${longest}"]`).click();
    rec(at, 'dose-checked', await pickDose(page, 'full'), { selector: 'input[value="full"]' });
    await page.evaluate(() => {
      const log = [];
      window.__uiAuditMeter = log;
      const start = performance.now();
      const head = document.querySelector('.meter-head');
      const note = document.getElementById('meter-note');
      const tick = () => {
        log.push({
          num: document.getElementById('meter-num').textContent,
          headX: head.getBoundingClientRect().left,
          noteX: note.getBoundingClientRect().left,
        });
        if (performance.now() - start < 1100) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.locator('#go').click();
    await settle(page);
    await page.waitForTimeout(300);
    const frames = await page.evaluate(() => window.__uiAuditMeter);
    const span = (k) => Math.max(...frames.map((f) => f[k])) - Math.min(...frames.map((f) => f[k]));
    const moved = Math.max(span('headX'), span('noteX'));
    rec(at, 'meter-layout-stable', moved <= 1, {
      selector: '.meter-head, #meter-note',
      severity: 'warn',
      data: {
        movedPx: Math.round(moved * 10) / 10,
        frames: frames.length,
        headX: [...new Set(frames.map((f) => Math.round(f.headX)))],
        numbers: [...new Set(frames.map((f) => f.num))].slice(0, 6),
      },
    });
    const meterBox = await page.locator('#meter-num').boundingBox();
    rec(
      at,
      'meter-in-view-after-run',
      meterBox && meterBox.y >= 0 && meterBox.y + meterBox.height <= vp.h,
      { selector: '#meter-num', severity: 'warn', data: { box: meterBox, viewportHeight: vp.h } },
    );
    await audit(page, at, 'result');
    // What the screen shows right after the run: the reading, and the buttons stuck under it.
    await shot(page, at, 'fold', { fullPage: false });
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, at, 'full', { fullPage: true });

    // Keyboard: every stop has a ring and is on screen.
    at = step('focus');
    await focusPass(page, at);

    // Copy.
    at = step('copy');
    await page.locator('#copy').click();
    const status = await page
      .waitForFunction(() => document.getElementById('status').textContent, null, {
        timeout: 5000,
      })
      .then(
        (h) => h.jsonValue(),
        () => '',
      );
    rec(at, 'copy-status', status === L.copied, {
      selector: '#status',
      data: { text: status, expected: L.copied },
    });
    rec(at, 'copy-status-visible', await page.locator('#status').isVisible(), {
      selector: '#status',
    });
    const clip = await page.evaluate(() =>
      navigator.clipboard.readText().catch((e) => `ERROR ${e}`),
    );
    const outText = await page.locator('#output').textContent();
    rec(at, 'copy-clipboard', norm(clip) === norm(outText) && norm(clip).length > 0, {
      selector: '#copy',
      data: { clipboard: clip.slice(0, 80), output: (outText ?? '').slice(0, 80) },
    });
    await audit(page, at, 'result');

    // Another spoonful, up to the limit: each one reads higher and keeps the text it was
    // added to; the last one leaves the button disabled with a line in #status.
    const spoon = page.locator('#spoon');
    const reading = async () =>
      Number(((await page.locator('#meter-sr').textContent()) ?? '').match(/[\d.]+(?=%)/)?.[0]);
    const kept = (before, after) => {
      const tokens = (t) => (t ?? '').replace(/\*\*/g, '').toLowerCase().match(L.words) ?? [];
      const left = new Map();
      for (const t of tokens(after)) left.set(t, (left.get(t) ?? 0) + 1);
      const was = tokens(before);
      let hits = 0;
      for (const t of was) {
        if ((left.get(t) ?? 0) > 0) {
          hits++;
          left.set(t, left.get(t) - 1);
        }
      }
      return hits / Math.max(was.length, 1);
    };
    const seasoned = outText;
    let before = outText;
    let was = await reading();
    let spoons = 0;
    for (let i = 1; i <= SPOON_LIMIT; i++) {
      at = step(`spoon-${i}`, { sample: longest, dose: 'full' });
      await spoon.click();
      await settle(page);
      const after = await page.locator('#output').textContent();
      const now = await reading();
      const data = { was, now };
      if (norm(after) === norm(before)) {
        // It may stop early, but only near the top of the scale.
        rec(at, 'spoon-stops-only-near-top', was >= 99.5, { selector: '#spoon', data });
        break;
      }
      spoons++;
      rec(at, 'spoon-raises-meter', now > was || (was >= 99.5 && now >= was), {
        selector: '#meter-sr',
        data,
      });
      const share = kept(before, after);
      rec(at, 'spoon-keeps-text', share >= 0.9, {
        selector: '#output',
        data: { kept: Math.round(share * 1000) / 1000 },
      });
      await audit(page, at, 'result');
      [before, was] = [after, now];
    }
    at = step('spoon-limit', { sample: longest, dose: 'full' });
    const limit = await page.evaluate(() => ({
      ariaDisabled: document.getElementById('spoon').getAttribute('aria-disabled'),
      status: document.getElementById('status').textContent,
    }));
    rec(at, 'spoon-limit-disables', limit.ariaDisabled === 'true', {
      selector: '#spoon',
      data: { ...limit, spoons },
    });
    rec(at, 'spoon-limit-status', limit.status === L.tooSalty, {
      selector: '#status',
      data: { text: limit.status, expected: L.tooSalty },
    });
    // Pressing it again changes nothing.
    await spoon.click({ force: true });
    await settle(page);
    rec(
      at,
      'spoon-limit-holds',
      norm(await page.locator('#output').textContent()) === norm(before),
      { selector: '#spoon' },
    );
    await audit(page, at, 'result');
    // The bar at the limit, halfway down the result.
    await page.evaluate(() => {
      const body = document.querySelector('.result-body').getBoundingClientRect();
      window.scrollBy(0, Math.max(0, body.top + body.height / 2 - window.innerHeight));
    });
    await page.waitForTimeout(80);
    await audit(page, at, 'result');
    await shot(page, at, 'limit', { fullPage: false });

    // Try again: back to the text as written, same dose, another style, spoon on again.
    at = step('retry', { sample: longest, dose: 'full' });
    await page.locator('#retry').click();
    await settle(page);
    const retried = await page.locator('#output').textContent();
    rec(at, 'retry-changes-output', ![seasoned, before].map(norm).includes(norm(retried)), {
      selector: '#retry',
    });
    rec(
      at,
      'retry-keeps-dose',
      await page.locator('input[name="dose"][value="full"]').isChecked(),
      { selector: 'input[value="full"]' },
    );
    rec(at, 'retry-resets-spoon', (await spoon.getAttribute('aria-disabled')) === 'false', {
      selector: '#spoon',
    });
    await audit(page, at, 'result');

    // Share: open by click, close with Escape; open by keyboard, close with the button;
    // open again, close on the backdrop.
    at = step('share-open', { sample: longest, dose: 'full' });
    await page.locator('#share').click();
    const opened = await waitDialog(page, true);
    rec(at, 'share-open', opened, { selector: '#share-dialog' });
    if (opened) {
      const img = await page.evaluate(async () => {
        const el = document.getElementById('share-img');
        await el.decode().catch(() => {});
        const r = el.getBoundingClientRect();
        return {
          src: el.src.slice(0, 22),
          naturalWidth: el.naturalWidth,
          naturalHeight: el.naturalHeight,
          width: Math.round(r.width * 10) / 10,
          height: Math.round(r.height * 10) / 10,
          active: document.activeElement?.id,
          tip: document.getElementById('share-tip').textContent,
          tipShown: !document.getElementById('share-tip').hidden,
          download: !document.getElementById('share-download').hidden,
        };
      });
      rec(
        at,
        'share-image',
        img.src.startsWith('data:image/png') &&
          img.naturalWidth === 1080 &&
          img.naturalHeight === 1440,
        { selector: '#share-img', data: img },
      );
      rec(at, 'share-image-shape', Math.abs(img.width / img.height - 0.75) < 0.01, {
        selector: '#share-img',
        data: img,
      });
      rec(at, 'share-image-readable', img.height >= 300, {
        selector: '#share-img',
        severity: 'warn',
        data: img,
      });
      rec(at, 'share-focus-on-close', img.active === 'share-close', {
        selector: '#share-close',
        data: { active: img.active },
      });
      // A phone is told to press and hold; a desktop has the download button and no tip.
      rec(at, 'share-tip', vp.mobile ? img.tipShown && L.tipTouch.test(img.tip) : !img.tipShown, {
        selector: '#share-tip',
        data: { tip: img.tip, shown: img.tipShown },
      });
      rec(at, 'share-download-button', img.download === !vp.mobile, {
        selector: '#share-download',
        data: { shown: img.download, mobile: Boolean(vp.mobile) },
      });
      await audit(page, at, 'share');
      await shot(page, at, 'share', { fullPage: false });

      await page.keyboard.press('Escape');
      await waitDialog(page, false);
      checkClosed(at, 'escape', await dialogState(page), L);

      at = step('share-keyboard', { sample: longest, dose: 'full' });
      await page.locator('#share').focus();
      await page.keyboard.press('Enter');
      const openedByKey = await waitDialog(page, true);
      rec(at, 'share-open-keyboard', openedByKey, { selector: '#share-dialog' });
      if (openedByKey) {
        const f = await page.evaluate(focusProbe, 'current');
        rec(at, 'share-focus-on-close', f.desc === 'button#share-close', {
          selector: '#share-close',
          data: { active: f.desc },
        });
        recordFocus(at, f);
        await dialogFocusPass(page, at);
        await page.locator('#share-close').click();
        await waitDialog(page, false);
        checkClosed(at, 'button', await dialogState(page), L);
      }

      at = step('share-backdrop', { sample: longest, dose: 'full' });
      await page.locator('#share').click();
      if (await waitDialog(page, true)) {
        await page.mouse.click(3, 3);
        await waitDialog(page, false);
        checkClosed(at, 'backdrop', await dialogState(page), L);
      } else rec(at, 'share-open', false, { selector: '#share-dialog' });
    }

    // About 5000 characters of the samples, over the limit, at the full dose.
    const long = longInput(lang);
    at = step('long', { sample: `long-${[...long].length}`, dose: 'full' });
    await season(page, at, { text: long, dose: 'full' });
    const notice = await page.locator('#notice').evaluate((el) => ({
      text: el.textContent,
      visible: el.checkVisibility(),
    }));
    rec(at, 'long-notice', notice.visible && notice.text === L.truncated, {
      selector: '#notice',
      data: { ...notice, expected: L.truncated },
    });
    const count = await page
      .locator('#count')
      .evaluate((el) => ({ text: el.textContent, over: el.classList.contains('over') }));
    rec(at, 'long-count', count.over && count.text === `${[...long.trim()].length} / 5000`, {
      selector: '#count',
      data: count,
    });
    await audit(page, at, 'result');
    if (LONG_SHOTS.has(vp.name)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, at, 'long', { fullPage: true, scale: 'css' });
    }

    // With a long result, scroll the page: the rail must not run into the footer, where it
    // is sticky the main button stays on screen, and the result's buttons stay at hand
    // halfway down and sit under the text at the end.
    {
      const sticky = await page.evaluate(
        () => getComputedStyle(document.querySelector('.panel-input')).position,
      );
      for (const spot of ['middle', 'bottom']) {
        at = step(`scrolled-${spot}`, { sample: 'long', dose: 'full' });
        await page.evaluate((s) => {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo(0, s === 'bottom' ? max : Math.round(max / 2));
        }, spot);
        await page.waitForTimeout(80);
        await audit(page, at, 'result');
        if (sticky === 'sticky' && spot === 'middle') {
          const go = await page.locator('#go').boundingBox();
          rec(at, 'sticky-button-in-view', go && go.y >= 0 && go.y + go.height <= vp.h, {
            selector: '#go',
            data: { box: go, viewportHeight: vp.h },
          });
        }
      }
    }

    // A 300-character URL in a sentence.
    at = step('token', { sample: 'url-300', dose: 'full' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await season(page, at, { text: L.token(LONG_URL), dose: 'full' });
    await audit(page, at, 'result');
    if (LONG_SHOTS.has(vp.name)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, at, 'token', { fullPage: true });
    }

    // The language link goes to the other edition, and Back comes home.
    at = step('lang-link');
    const other = LANGS[L.other];
    const here = page.url();
    const target = new URL(other.path, BASE).href;
    await page.locator('#lang-switch').click();
    const went = await page.waitForURL(target, { timeout: 10000 }).then(
      () => true,
      () => false,
    );
    const otherLang = await page.evaluate(() => document.documentElement.lang);
    rec(at, 'lang-link-navigates', went && otherLang === other.htmlLang, {
      selector: '#lang-switch',
      data: { url: page.url(), expected: target, lang: otherLang },
    });
    await audit(page, { ...at, lang: L.other, step: `lang-link landed (from ${lang})` }, 'idle');
    await page.goBack();
    const back = await page.waitForURL(here, { timeout: 10000 }).then(
      () => true,
      () => false,
    );
    const backLang = await page.evaluate(() => document.documentElement.lang);
    rec(at, 'lang-link-back', back && backLang === L.htmlLang, {
      selector: '#lang-switch',
      data: { url: page.url(), expected: here, lang: backLang },
    });
    const restored = await page.evaluate(() => document.getElementById('result').dataset.state);
    await audit(page, { ...at, step: 'lang-back' }, restored === 'done' ? 'result' : 'idle');
  } catch (error) {
    rec({ ...base, step: state.step }, 'flow-completed', false, {
      data: { error: String(error?.stack ?? error).slice(0, 2000) },
    });
  }

  const at = { ...base, step: 'whole run' };
  const consoleErrors = problems.filter((p) => p.type === 'console' || p.type === 'pageerror');
  const network = problems.filter((p) => p.type === 'requestfailed' || p.type === 'http');
  rec(at, 'console-clean', consoleErrors.length === 0, {
    selector: 'console',
    data: consoleErrors,
  });
  rec(at, 'network-clean', network.length === 0, { selector: 'network', data: network });
  await context.close();
}

/** The Chinese page for a browser that does not ask for Chinese. */
async function hintFlow(browser, vp, theme) {
  const base = { lang: 'zh', viewport: vp.name, theme };
  const state = { at: base, step: 'hint' };
  const context = await browser.newContext(contextOptions(vp, theme, 'en-US'));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const problems = watch(page, state);
  const step = (name) => {
    state.step = name;
    return { ...base, step: name };
  };
  const home = new URL(LANGS.zh.path, BASE).href;
  const hint = page.locator('#en-hint');

  try {
    await page.goto(home);
    let at = step('hint');
    rec(at, 'hint-visible', await hint.isVisible(), { selector: '#en-hint' });
    const href = await hint.locator('a').getAttribute('href');
    rec(at, 'hint-link-href', href === 'en/', { selector: '#en-hint a', data: { href } });
    await audit(page, at, 'idle');
    await goOnFirstScreen(page, at, vp);
    await shot(page, at, 'hint', { fullPage: false });

    at = step('hint-focus');
    const order = await focusPass(page, at);
    rec(
      at,
      'hint-first-in-tab-order',
      order[0]?.startsWith('a[href="en/"]') && order[1] === 'button.en-hint-close',
      { selector: '#en-hint', severity: 'warn', data: { first: order.slice(0, 3) } },
    );

    at = step('hint-link');
    await hint.locator('a').click();
    const went = await page.waitForURL(new URL('en/', home).href, { timeout: 10000 }).then(
      () => true,
      () => false,
    );
    rec(at, 'hint-link-navigates', went, { selector: '#en-hint a', data: { url: page.url() } });
    await page.goBack();
    await page.waitForURL(home, { timeout: 10000 }).catch(() => {});
    rec(at, 'hint-still-offered-after-back', await hint.isVisible(), { selector: '#en-hint' });

    at = step('hint-dismiss');
    await page.locator('.en-hint-close').click();
    const after = await page.evaluate(async (k) => {
      // Let a frame pass: Chrome only moves focus off a hidden element at its next update.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      let stored = null;
      try {
        stored = localStorage.getItem(k);
      } catch {}
      return {
        visible: document.getElementById('en-hint').checkVisibility(),
        on: document.documentElement.classList.contains('en-hint-on'),
        stored,
        active: document.activeElement?.tagName,
      };
    }, HINT_KEY);
    rec(at, 'hint-dismiss', !after.visible && !after.on, {
      selector: '.en-hint-close',
      data: after,
    });
    rec(at, 'hint-dismiss-remembered', after.stored === '1', {
      selector: '.en-hint-close',
      data: after,
    });
    rec(at, 'hint-dismiss-keeps-focus', after.active !== 'BODY', {
      selector: '.en-hint-close',
      severity: 'warn',
      data: { activeAfterDismiss: after.active },
    });
    await audit(page, at, 'idle');

    at = step('hint-reload');
    await page.reload();
    rec(at, 'hint-stays-dismissed', !(await hint.isVisible()), { selector: '#en-hint' });
  } catch (error) {
    rec({ ...base, step: state.step }, 'flow-completed', false, {
      data: { error: String(error?.stack ?? error).slice(0, 2000) },
    });
  }
  const at = { ...base, step: 'hint run' };
  const consoleErrors = problems.filter((p) => p.type === 'console' || p.type === 'pageerror');
  const network = problems.filter((p) => p.type === 'requestfailed' || p.type === 'http');
  rec(at, 'console-clean', consoleErrors.length === 0, {
    selector: 'console',
    data: consoleErrors,
  });
  rec(at, 'network-clean', network.length === 0, { selector: 'network', data: network });
  await context.close();
}

// ---------------------------------------------------------------------------------------
// Report

function groupFailures(list) {
  const groups = new Map();
  for (const c of list) {
    const key = `${c.name}|${c.selector}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        name: c.name,
        selector: c.selector,
        severity: c.severity,
        count: 0,
        langs: new Set(),
        viewports: new Set(),
        themes: new Set(),
        steps: new Set(),
        worst: null,
      };
      groups.set(key, g);
    }
    g.count++;
    g.langs.add(c.lang);
    g.viewports.add(c.viewport);
    g.themes.add(c.theme);
    g.steps.add(c.step);
    const size = Number(c.data?.over ?? c.data?.cut ?? c.data?.movedPx ?? c.data?.ix ?? 0);
    if (!g.worst || size > g.worstSize) {
      g.worst = c;
      g.worstSize = size;
    }
  }
  const order = (a, b) =>
    ALL_VIEWPORTS.findIndex((v) => v.name === a) - ALL_VIEWPORTS.findIndex((v) => v.name === b);
  return [...groups.values()]
    .map((g) => ({
      name: g.name,
      selector: g.selector,
      severity: g.severity,
      count: g.count,
      langs: [...g.langs],
      viewports: [...g.viewports].sort(order),
      themes: [...g.themes],
      steps: [...g.steps].slice(0, 12),
      worst: g.worst,
    }))
    .sort((a, b) => b.count - a.count);
}

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

async function makeThumbs(browser) {
  mkdirSync(join(OUT, 'thumbs'), { recursive: true });
  const page = await browser.newPage();
  for (const s of shots) {
    const b64 = readFileSync(join(OUT, s.file)).toString('base64');
    const jpeg = await page.evaluate(
      async ({ b64, width, maxHeight }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const scale = width / img.naturalWidth;
        const height = Math.min(maxHeight, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, img.naturalWidth, height / scale, 0, 0, width, height);
        return {
          data: canvas.toDataURL('image/jpeg', 0.82).split(',')[1],
          cropped: height < Math.round(img.naturalHeight * scale),
          size: [img.naturalWidth, img.naturalHeight],
        };
      },
      { b64, width: 320, maxHeight: 960 },
    );
    s.thumb = `thumbs/${s.file.replace(/\.png$/, '.jpg')}`;
    s.cropped = jpeg.cropped;
    s.size = jpeg.size;
    writeFileSync(join(OUT, s.thumb), Buffer.from(jpeg.data, 'base64'));
  }
  await page.close();
}

function contactSheet(report) {
  const { totals, meta } = report;
  const groupTable = (groups, title) => {
    if (!groups.length) return `<h2>${esc(title)}</h2><p class="ok">None.</p>`;
    const rows = groups
      .map(
        (g) => `<tr>
  <td><code>${esc(g.name)}</code></td>
  <td><code>${esc(g.selector)}</code></td>
  <td class="n">${g.count}</td>
  <td>${esc(g.langs.join(', '))}</td>
  <td>${esc(g.viewports.join(', '))}</td>
  <td>${esc(g.themes.join(', '))}</td>
  <td>${esc(g.steps.join(', '))}</td>
  <td><details><summary>${esc(where(g.worst))}</summary><pre>${esc(JSON.stringify(g.worst.data, null, 2) ?? '')}</pre></details></td>
</tr>`,
      )
      .join('\n');
    return `<h2>${esc(title)} (${groups.length} kinds)</h2>
<table>
<thead><tr><th>Check</th><th>Selector</th><th>Times</th><th>Lang</th><th>Viewports</th><th>Themes</th><th>Steps</th><th>Worst case</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
  };
  const sections = [];
  for (const lang of Object.keys(LANGS)) {
    const blocks = [];
    for (const vp of ALL_VIEWPORTS) {
      const items = shots.filter((s) => s.lang === lang && s.viewport === vp.name);
      if (!items.length) continue;
      const figures = items
        .map(
          (s) => `<figure>
  <a href="${esc(s.file)}"><img src="${esc(s.thumb ?? s.file)}" alt="${esc(s.file)}" loading="lazy" /></a>
  <figcaption>${esc(s.theme)}, ${esc(s.kind)}${s.cropped ? ' (top shown)' : ''}<br /><a href="${esc(s.file)}">${esc(s.file)}</a></figcaption>
</figure>`,
        )
        .join('\n');
      blocks.push(`<h3>${esc(vp.name)}${vp.mobile ? ` (mobile, DPR ${vp.dpr})` : ''}</h3>
<div class="grid">
${figures}
</div>`);
    }
    sections.push(`<section><h2>${lang === 'zh' ? 'Chinese page' : 'English page'}</h2>
${blocks.join('\n')}
</section>`);
  }
  const consoleList = report.pageProblems.length
    ? `<ul>${report.pageProblems
        .map((p) => `<li>${esc(where(p))}: [${esc(p.type)}] ${esc(p.text)}</li>`)
        .join('')}</ul>`
    : '<p class="ok">None.</p>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>UI audit</title>
<style>
  body { margin: 24px; font: 14px/1.5 system-ui, sans-serif; color: #222; background: #fafafa; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 28px 0 8px; }
  h3 { font-size: 15px; margin: 20px 0 8px; }
  .meta { color: #555; }
  .bad { color: #a40000; font-weight: 600; }
  .ok { color: #1d6b1d; }
  table { border-collapse: collapse; width: 100%; background: #fff; }
  th, td { border: 1px solid #ddd; padding: 4px 6px; text-align: left; vertical-align: top; }
  td.n { text-align: right; }
  pre { max-width: 560px; max-height: 320px; overflow: auto; font-size: 12px; margin: 4px 0; }
  .grid { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
  figure { margin: 0; width: 320px; background: #fff; border: 1px solid #ddd; padding: 6px; }
  figure img { display: block; width: 100%; height: auto; }
  figcaption { margin-top: 4px; font-size: 12px; word-break: break-all; }
</style>
</head>
<body>
<h1>UI audit</h1>
<p class="meta">${esc(meta.base)} · ${esc(meta.finished)} · ${esc(meta.durationText)} · ${meta.quick ? 'quick run' : 'full run'} · Chromium ${esc(meta.browser)}</p>
<p class="${totals.failed ? 'bad' : 'ok'}">${totals.checks} checks: ${totals.passed} passed, ${totals.failed} failed, ${totals.warnings} warnings.</p>
${groupTable(report.failureGroups, 'Failures')}
${groupTable(report.warningGroups, 'Warnings')}
<h2>Console, page and network errors</h2>
${consoleList}
${sections.join('\n')}
</body>
</html>
`;
}

// ---------------------------------------------------------------------------------------
// Run

const res = await fetch(BASE).catch((e) => e);
if (!(res instanceof Response) || !res.ok) {
  console.error(`Nothing usable at ${BASE} (${res instanceof Response ? res.status : res}).`);
  console.error('Serve the build first: npm run preview');
  process.exit(2);
}

mkdirSync(OUT, { recursive: true });
const started = new Date();
const browser = await chromium.launch();
const combos = [];
for (const lang of Object.keys(LANGS)) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      combos.push({ lang, vp, theme, kind: 'main' });
      if (lang === 'zh') combos.push({ lang, vp, theme, kind: 'hint' });
    }
  }
}
console.log(`Auditing ${BASE} -> ${relative(process.cwd(), OUT) || '.'} (${combos.length} runs)`);
for (const [i, c] of combos.entries()) {
  const t = Date.now();
  const before = checks.filter((x) => !x.ok && x.severity === 'error').length;
  console.log(`[${i + 1}/${combos.length}] ${c.lang} ${c.vp.name} ${c.theme} ${c.kind}`);
  if (c.kind === 'main') await mainFlow(browser, c.lang, c.vp, c.theme);
  else await hintFlow(browser, c.vp, c.theme);
  const after = checks.filter((x) => !x.ok && x.severity === 'error').length;
  console.log(`    ${((Date.now() - t) / 1000).toFixed(1)}s, ${after - before} new failures`);
}
await makeThumbs(browser);
const browserVersion = browser.version();
await browser.close();

const finished = new Date();
const seconds = Math.round((finished - started) / 1000);
const failures = checks.filter((c) => !c.ok && c.severity === 'error');
const warnings = checks.filter((c) => !c.ok && c.severity !== 'error');
const report = {
  meta: {
    base: BASE,
    out: OUT,
    quick: QUICK,
    started: started.toISOString(),
    finished: finished.toISOString(),
    durationSeconds: seconds,
    durationText: `${Math.floor(seconds / 60)}m ${seconds % 60}s`,
    browser: browserVersion,
    node: process.version,
    viewports: VIEWPORTS.map((v) => v.name),
    themes: THEMES,
    langs: Object.keys(LANGS),
    doses: DOSES,
    longUrl: LONG_URL,
  },
  totals: {
    checks: checks.length,
    passed: checks.filter((c) => c.ok).length,
    failed: failures.length,
    warnings: warnings.length,
  },
  failureGroups: groupFailures(failures),
  warningGroups: groupFailures(warnings),
  pageProblems,
  screenshots: shots,
  failures,
  warnings,
  checks,
};
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
writeFileSync(join(OUT, 'index.html'), contactSheet(report));

console.log(
  `\n${report.totals.checks} checks, ${report.totals.passed} passed, ${report.totals.failed} failed, ${report.totals.warnings} warnings in ${report.meta.durationText}.`,
);
for (const g of report.failureGroups) {
  console.log(`  FAIL x${g.count} ${g.name} ${g.selector} (${g.langs} | ${g.viewports.join(' ')})`);
}
for (const g of report.warningGroups) {
  console.log(`  warn x${g.count} ${g.name} ${g.selector} (${g.langs} | ${g.viewports.join(' ')})`);
}
console.log(`Report: ${join(OUT, 'report.json')}\nContact sheet: ${join(OUT, 'index.html')}`);
process.exit(failures.length ? 1 : 0);
