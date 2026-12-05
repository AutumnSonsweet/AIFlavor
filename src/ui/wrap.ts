/** Punctuation that must not start a line. */
export const NO_START = '，。、；：？！）】」』”’》〉…—·,.;:?!)]}%‰～~';
/** Opening marks that must not end a line. */
export const NO_END = '（【「『“‘《〈([{';

const ATTACH_RE = /[\u{200D}\u{FE0E}\u{FE0F}\u{20E3}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|\p{M}/u;
const WORD_RE = /^[A-Za-z0-9'’_@#&+\-./:]+$/;
const REGIONAL_RE = /^[\u{1F1E6}-\u{1F1FF}]$/u;
const ZWJ = String.fromCodePoint(0x200d);

/**
 * Split text into units that may not be broken: one Han character, one Latin
 * word, one emoji with its modifiers, or one flag.
 */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const ch of text) {
    const i = out.length - 1;
    const prev = out[i];
    if (prev !== undefined) {
      const joinsEmoji = ATTACH_RE.test(ch) || prev.endsWith(ZWJ);
      const joinsWord = WORD_RE.test(ch) && WORD_RE.test(prev);
      const joinsFlag = REGIONAL_RE.test(ch) && REGIONAL_RE.test(prev);
      if (joinsEmoji || joinsWord || joinsFlag) {
        out[i] = prev + ch;
        continue;
      }
    }
    out.push(ch);
  }
  return out;
}

function firstChar(s: string): string {
  return Array.from(s)[0] ?? '';
}

function lastChar(s: string): string {
  const points = Array.from(s);
  return points[points.length - 1] ?? '';
}

/**
 * Greedy line breaking with simple kinsoku rules. A closing mark that would start
 * a line pulls the unit before it down instead; an opening mark that would end a
 * line moves to the next one. Width never exceeds maxWidth unless a single unit does.
 */
export function wrapLine(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const units = tokenize(text).flatMap((u) =>
    measure(u) > maxWidth && u.length > 1 ? Array.from(u) : [u],
  );
  const lines: string[] = [];
  let cur: string[] = [];
  let width = 0;
  const widthOf = (xs: string[]) => xs.reduce((w, u) => w + measure(u), 0);

  for (const unit of units) {
    const w = measure(unit);
    if (cur.length === 0 || width + w <= maxWidth) {
      if (cur.length === 0 && unit.trim() === '') continue;
      cur.push(unit);
      width += w;
      continue;
    }
    let next: string[] = [unit];
    if (NO_START.includes(firstChar(unit))) {
      // Pull trailing units down with the punctuation, keeping at least one on the line.
      while (cur.length > 1) {
        const moved = cur.pop() as string;
        next.unshift(moved);
        if (!NO_START.includes(firstChar(moved))) break;
      }
    }
    while (cur.length > 1 && NO_END.includes(lastChar(cur[cur.length - 1] ?? ''))) {
      next.unshift(cur.pop() as string);
    }
    lines.push(cur.join('').trimEnd());
    next = next[0]?.trim() === '' ? next.slice(1) : next;
    cur = next;
    width = widthOf(cur);
  }
  if (cur.length > 0) lines.push(cur.join('').trimEnd());
  return lines;
}

/** Cut to `max` characters, adding an ellipsis when something was dropped. */
export function clip(text: string, max: number): string {
  const points = Array.from(text);
  if (points.length <= max) return text;
  return `${points.slice(0, max).join('').trimEnd()}…`;
}

/**
 * Cut to at most `max` characters at a word boundary, adding an ellipsis when
 * something was dropped. Falls back to a hard cut when one word is longer than `max`.
 */
export function clipWords(text: string, max: number): string {
  const points = Array.from(text);
  if (points.length <= max) return text;
  const head = points.slice(0, max + 1).join('');
  const at = head.search(/\s\S*$/);
  const cut = at > 0 ? head.slice(0, at) : points.slice(0, max).join('');
  return `${cut.replace(/[\s,;:.!?…—–-]+$/u, '')}…`;
}

export interface Line {
  text: string;
  bold: boolean;
  /** Extra space above, in line heights. */
  gap: number;
}

/**
 * Turn flavored text into drawable lines. Markdown bold markers go away; a line
 * that was entirely bold stays bold.
 */
export function layoutText(
  text: string,
  maxWidth: number,
  measure: (s: string, bold: boolean) => number,
): Line[] {
  const out: Line[] = [];
  let pendingGap = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) {
      if (out.length > 0) pendingGap = 0.4;
      continue;
    }
    const whole = /^\*\*(.+)\*\*$/.exec(line);
    const bold = whole !== null;
    const plain = (whole?.[1] ?? line).replace(/\*\*/g, '');
    const wrapped = wrapLine(plain, maxWidth, (s) => measure(s, bold));
    wrapped.forEach((t, i) => {
      out.push({ text: t, bold, gap: i === 0 ? pendingGap : 0 });
    });
    pendingGap = 0;
  }
  return out;
}
