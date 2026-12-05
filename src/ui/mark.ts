// The site mark: a tilted shaker dropping three grains onto a line of text.
// No imports, so vite.config.ts and scripts/ can load this file directly.

/**
 * Paints: `fill` is the MSG yellow of a body, `ink` draws on or around a body,
 * `loose` is for bits that sit on the page itself (grains, lines of text), which
 * have to flip to a light color on dark backgrounds.
 */
export type Paint = 'fill' | 'ink' | 'loose';

export interface Shape {
  d: string;
  fill?: Paint;
  stroke?: Paint;
  /** Stroke width in viewBox units. Caps and joins are round. */
  width?: number;
  /** Degrees, around (cx, cy). */
  rotate?: [number, number, number];
}

export interface Mark {
  /** Square viewBox side. */
  size: number;
  shapes: readonly Shape[];
}

export interface Icon {
  /** For 32px and up: header, touch icon, share images. */
  full: Mark;
  /** Redrawn on a 16 grid for the browser tab. */
  small: Mark;
}

export const PALETTES = {
  light: { fill: '#F3D27A', ink: '#5B3A1A', loose: '#5B3A1A' },
  dark: { fill: '#E8C468', ink: '#2B1B09', loose: '#E8C468' },
} as const;

export type Palette = (typeof PALETTES)['light'] | (typeof PALETTES)['dark'];

/** A tilted shaker; three grains fall from its cap onto a line of text. */
export const SHAKER: Icon = {
  full: {
    size: 64,
    shapes: [
      // Drawn upright around (36, 26), then tipped so the cap points down and left.
      {
        d: 'M26 24h20v18a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z',
        fill: 'fill',
        stroke: 'ink',
        width: 2.5,
        rotate: [-135, 36, 26],
      },
      {
        d: 'M27 21c0-6 4-10 9-10s9 4 9 10v3H27z',
        fill: 'fill',
        stroke: 'ink',
        width: 2.5,
        rotate: [-135, 36, 26],
      },
      { d: 'M24.5 23.5h23', stroke: 'ink', width: 3, rotate: [-135, 36, 26] },
      {
        d: 'M32 16.5h.01M36 15h.01M40 16.5h.01',
        stroke: 'ink',
        width: 2.6,
        rotate: [-135, 36, 26],
      },
      { d: 'M22 41.5l1.2 1.6M28.2 44.5l.6 1.9M20.6 49l1.3 1.4', stroke: 'loose', width: 3 },
      { d: 'M8 57h14M27 57h29', stroke: 'loose', width: 4 },
    ],
  },
  small: {
    size: 16,
    shapes: [
      // Bigger than a straight scale-down: the body fills the top right of the tile.
      {
        d: 'M4.5 8h7v5.5a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5z',
        fill: 'fill',
        stroke: 'ink',
        width: 1,
        rotate: [-135, 8, 8],
      },
      {
        d: 'M5 8c0-2 1.3-3.4 3-3.4s3 1.4 3 3.4z',
        fill: 'fill',
        stroke: 'ink',
        width: 1,
        rotate: [-135, 8, 8],
      },
      { d: 'M3.6 12.2h.01M6.2 12.6h.01', stroke: 'loose', width: 1.7 },
      { d: 'M1 15h3.5M7.5 15h7.5', stroke: 'loose', width: 1.5 },
    ],
  },
};

const CLASS = { fill: 'F', ink: 'I', loose: 'L' } as const;

function shapeTag(s: Shape): string {
  const cls = [s.fill ? `f${CLASS[s.fill]}` : '', s.stroke ? `s${CLASS[s.stroke]}` : '']
    .filter(Boolean)
    .join(' ');
  const attrs = [`d="${s.d}"`, `class="${cls}"`];
  if (!s.fill) attrs.push('fill="none"');
  if (s.stroke) attrs.push(`stroke-width="${s.width ?? 1}"`);
  if (s.rotate) attrs.push(`transform="rotate(${s.rotate.join(' ')})"`);
  return `<path ${attrs.join(' ')}/>`;
}

function paintRules(p: Palette): string {
  return (['fill', 'ink', 'loose'] as const)
    .map((k) => `.f${CLASS[k]}{fill:${p[k]}}.s${CLASS[k]}{stroke:${p[k]}}`)
    .join('');
}

/**
 * SVG markup for a mark.
 * - inline: colors come from the page's CSS (see .mark in styles.css)
 * - favicon: light colors, switched for dark browser chrome where the browser allows
 * - light / dark: colors baked in
 */
export function toSvg(mark: Mark, mode: 'inline' | 'favicon' | 'light' | 'dark'): string {
  let style = '';
  if (mode === 'favicon') {
    style = `<style>${paintRules(PALETTES.light)}@media (prefers-color-scheme:dark){${paintRules(PALETTES.dark)}}</style>`;
  } else if (mode !== 'inline') {
    style = `<style>${paintRules(PALETTES[mode])}</style>`;
  }
  const size = mark.size;
  const head =
    mode === 'inline'
      ? `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">`;
  return `${head}${style}<g stroke-linecap="round" stroke-linejoin="round">${mark.shapes.map(shapeTag).join('')}</g></svg>`;
}

/** The small mark as a data URL for <link rel="icon">. */
export function faviconHref(icon: Icon = SHAKER): string {
  return `data:image/svg+xml,${encodeURIComponent(toSvg(icon.small, 'favicon'))}`;
}

/** Draw a mark on a canvas, `px` wide, top left at (x, y). */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  mark: Mark,
  x: number,
  y: number,
  px: number,
  palette: Palette,
): void {
  const k = px / mark.size;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of mark.shapes) {
    ctx.save();
    if (s.rotate) {
      const [deg, cx, cy] = s.rotate;
      ctx.translate(cx, cy);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    const path = new Path2D(s.d);
    if (s.fill) {
      ctx.fillStyle = palette[s.fill];
      ctx.fill(path);
    }
    if (s.stroke) {
      ctx.strokeStyle = palette[s.stroke];
      ctx.lineWidth = s.width ?? 1;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  ctx.restore();
}
