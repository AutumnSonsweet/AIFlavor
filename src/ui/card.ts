// The before/after card. Only the share button needs it, so the page loads it on first use.
import type { Ingredients } from '../engine/core/label';
import { labelRows } from './label';
import { drawMark, PALETTES, SHAKER } from './mark';
import { formatScore, noteFor } from './meter';
import { LABEL_TEXT } from './strings/label';
import type { CardText, LabelText, Lang, MeterNotes } from './strings/types';
import { clip, clipWords, type Line, layoutText } from './wrap';

export const WIDTH = 1080;
export const HEIGHT = 1440;

const PAD = 72;
const CARD_PAD = 40;

const C = {
  bg: '#FBF8F1',
  paper: '#F3EEE3',
  card: '#FFFFFF',
  line: '#EAE2D2',
  text: '#1C1915',
  quiet: '#4D463D',
  muted: '#6A6156',
  accent: '#F3D27A',
  accentInk: '#3A2410',
  emph: '#6B4423',
};

type FontFn = (size: number, weight?: number) => string;

const fontFor =
  (family: string): FontFn =>
  (size, weight = 400) =>
    `${weight} ${size}px ${family}`;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

interface Block {
  lines: Line[];
  size: number;
  lineHeight: number;
  height: number;
}

function measureBlock(
  ctx: CanvasRenderingContext2D,
  font: FontFn,
  text: string,
  size: number,
  maxWidth: number,
): Block {
  const lineHeight = Math.round(size * 1.6);
  const lines = layoutText(text, maxWidth, (s, bold) => {
    ctx.font = font(size, bold ? 700 : 400);
    return ctx.measureText(s).width;
  });
  const height = lines.reduce((h, l) => h + lineHeight * (1 + l.gap), 0);
  return { lines, size, lineHeight, height };
}

/** Keep only the lines that fit, ending the last one with an ellipsis. */
function fitLines(block: Block, maxHeight: number): Block {
  let h = 0;
  const kept: Line[] = [];
  for (const line of block.lines) {
    const next = h + block.lineHeight * (1 + line.gap);
    if (next > maxHeight) break;
    kept.push(line);
    h = next;
  }
  if (kept.length < block.lines.length && kept.length > 0) {
    const last = kept[kept.length - 1] as Line;
    // Drop the last word when there are spaces to cut at, so English never ends in "sou…".
    const space = last.text.trimEnd().lastIndexOf(' ');
    const base =
      space > last.text.length / 2
        ? last.text.slice(0, space)
        : Array.from(last.text).slice(0, -1).join('');
    kept[kept.length - 1] = { ...last, text: `${base.replace(/[\s,;:.!?…—–-]+$/u, '')}…` };
  }
  return { ...block, lines: kept, height: h };
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  font: FontFn,
  block: Block,
  x: number,
  y: number,
  color: string,
) {
  let top = y;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  for (const line of block.lines) {
    top += block.lineHeight * line.gap;
    ctx.font = font(block.size, line.bold ? 700 : 400);
    ctx.fillText(line.text, x, top + block.lineHeight / 2);
    top += block.lineHeight;
  }
}

/** Everything on the card that is not the two texts and the score. */
export interface CardLook {
  text: CardText;
  notes: MeterNotes;
  lang: Lang;
}

export interface Comparison {
  original: string;
  flavored: string;
  score: number;
  ingredients: Ingredients;
}

/** The table draws at most this many added tells; the rest of the list is on the page. */
const TABLE_ITEMS = 4;

/** Height the nutrition table takes at the bottom of the card. */
function labelHeight(data: Comparison): number {
  const rows = Math.min(data.ingredients.items.length, TABLE_ITEMS) + 3;
  return 44 + rows * 40;
}

/** The nutrition table: black rules, AI content first and heavier. */
function drawLabel(
  ctx: CanvasRenderingContext2D,
  font: FontFn,
  data: Comparison,
  t: LabelText,
  top: number,
): void {
  // As wide as the text panels above it, so their edges line up.
  const tableW = WIDTH - PAD * 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const rows = labelRows(data.ingredients, formatScore(data.score), t).slice(0, TABLE_ITEMS + 2);
  const rowH = 40;
  const tableTop = top + 44;
  const cols = [PAD + 16, PAD + tableW - 200, PAD + tableW - 16];
  ctx.fillStyle = C.text;
  ctx.font = font(26, 700);
  ctx.fillText(t.table.title, PAD, top + 30);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(PAD, tableTop, tableW, rowH * (rows.length + 1));
  ctx.strokeStyle = C.text;
  ctx.lineWidth = 3;
  ctx.strokeRect(PAD, tableTop, tableW, rowH * (rows.length + 1));
  const cells = [
    [t.table.item, t.table.serving, t.table.per],
    ...rows.map((r) => [r.name, r.serving, r.per]),
  ];
  cells.forEach((cell, i) => {
    const y = tableTop + i * rowH;
    if (i > 0) {
      ctx.lineWidth = i === 1 || i === 2 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(PAD, y);
      ctx.lineTo(PAD + tableW, y);
      ctx.stroke();
    }
    const bold = i === 0 || i === 1;
    ctx.fillStyle = C.text;
    ctx.font = font(22, bold ? 700 : 400);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(cell[0] ?? '', cols[0] as number, y + rowH / 2, tableW - 260);
    ctx.textAlign = 'right';
    ctx.fillText(cell[1] ?? '', cols[1] as number, y + rowH / 2);
    ctx.fillText(cell[2] ?? '', cols[2] as number, y + rowH / 2);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Cut one side of the card to its budget: by word in English, by character in Chinese. */
export function clipFor(text: string, max: number, words: boolean): string {
  return words ? clipWords(text, max) : clip(text, max);
}

/** Draw the 1080x1440 before/after card. */
export function drawComparison(canvas: HTMLCanvasElement, data: Comparison, look: CardLook): void {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  const t = look.text;
  const font = fontFor(t.font);

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Header: mark and name on the left, the reading on the right.
  const markSize = 84;
  drawMark(ctx, SHAKER.full, PAD - 4, PAD - 6, markSize, PALETTES.light);
  const nameX = PAD + markSize + 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  ctx.font = font(44, 700);
  ctx.fillText(t.brand, nameX, t.tagline ? PAD + 22 : PAD + 38);
  if (t.tagline) {
    ctx.fillStyle = C.muted;
    ctx.font = font(24, 400);
    ctx.fillText(t.tagline, nameX, PAD + 66, WIDTH - nameX - PAD - 300);
  }

  const right = WIDTH - PAD;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.muted;
  ctx.font = font(26, 600);
  ctx.fillText(t.label, right, PAD + 22);
  const score = formatScore(data.score);
  ctx.fillStyle = C.emph;
  ctx.font = font(40, 700);
  const pctWidth = ctx.measureText('%').width;
  ctx.fillText('%', right, PAD + 112);
  ctx.font = font(96, 700);
  ctx.fillText(score, right - pctWidth - 4, PAD + 112);
  ctx.fillStyle = C.muted;
  ctx.font = font(24, 400);
  ctx.fillText(noteFor(data.score, look.notes), right, PAD + 156, WIDTH - PAD * 2);
  ctx.textAlign = 'left';

  // Footer.
  const footerTop = HEIGHT - PAD - 64;
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, footerTop - 28);
  ctx.lineTo(WIDTH - PAD, footerTop - 28);
  ctx.stroke();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.text;
  ctx.font = font(28, 700);
  ctx.fillText(t.brand, PAD, footerTop + 24);
  ctx.fillStyle = C.muted;
  ctx.font = font(24, 400);
  ctx.fillText(t.site, PAD, footerTop + 62);

  // The ingredient list sits above the footer.
  const labelText = LABEL_TEXT[look.lang];
  const listH = labelHeight(data);
  drawLabel(ctx, font, data, labelText, footerTop - 52 - listH);

  // Two cards between header and the list. Shrink the type until both fit.
  const top = PAD + 200;
  const bottom = footerTop - 56 - listH - 28;
  const gap = 28;
  const labelH = 36 + 18;
  const inner = WIDTH - PAD * 2 - CARD_PAD * 2;
  const original = clipFor(data.original.replace(/\s*\n\s*/g, ' '), t.originalMax, t.words);
  const flavored = clipFor(data.flavored, t.flavoredMax, t.words);

  let a = measureBlock(ctx, font, original, 30, inner);
  let b = measureBlock(ctx, font, flavored, 32, inner);
  const chrome = (CARD_PAD * 2 + labelH) * 2 + gap;
  for (let size = 32; size >= 24; size--) {
    a = measureBlock(ctx, font, original, size - 2, inner);
    b = measureBlock(ctx, font, flavored, size, inner);
    if (a.height + b.height + chrome <= bottom - top) break;
  }
  a = fitLines(a, Math.min(a.height, (bottom - top - chrome) * 0.35));
  b = fitLines(b, bottom - top - chrome - a.height);

  // Original: quiet, on paper.
  const aH = CARD_PAD * 2 + labelH + a.height;
  roundRect(ctx, PAD, top, WIDTH - PAD * 2, aH, 28);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.fillStyle = C.muted;
  ctx.font = font(26, 600);
  ctx.textBaseline = 'middle';
  ctx.fillText(t.before, PAD + CARD_PAD, top + CARD_PAD + 18);
  drawBlock(ctx, font, a, PAD + CARD_PAD, top + CARD_PAD + labelH, C.quiet);

  // Flavored: white card with an accent edge and a label pill.
  const bTop = top + aH + gap;
  const bH = CARD_PAD * 2 + labelH + b.height;
  roundRect(ctx, PAD, bTop, WIDTH - PAD * 2, bH, 28);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.strokeStyle = C.accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.font = font(26, 700);
  const pillW = ctx.measureText(t.after).width + 36;
  roundRect(ctx, PAD + CARD_PAD, bTop + CARD_PAD - 2, pillW, 40, 20);
  ctx.fillStyle = C.accent;
  ctx.fill();
  ctx.fillStyle = C.accentInk;
  ctx.textBaseline = 'middle';
  ctx.fillText(t.after, PAD + CARD_PAD + 18, bTop + CARD_PAD + 19);
  drawBlock(ctx, font, b, PAD + CARD_PAD, bTop + CARD_PAD + labelH, C.text);
}

/** The card as a PNG data URL. */
export function renderCard(data: Comparison, look: CardLook): string {
  const canvas = document.createElement('canvas');
  drawComparison(canvas, data, look);
  const url = canvas.toDataURL('image/png');
  if (!url.startsWith('data:image/png')) throw new Error('Canvas export failed');
  return url;
}
