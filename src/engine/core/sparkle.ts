import type { Rng } from './rng';
import type { Bank } from './types';

/** Emoji each answer style decorates its added lines with. */
export const SPARKLE: Readonly<Record<string, readonly string[]>> = {
  report: ['📌', '✅', '📊', '📝', '💡'],
  comfort: ['🫂', '💛', '🌱', '🤍', '🌷'],
  uplift: ['🚀', '💪', '✨', '🌟', '🔥'],
  poetic: ['🌙', '🍃', '✨', '🌸', '🌊'],
  blunt: ['👉', '⚡', '🎯', '✅', '💥'],
  sycophant: ['🥰', '👏', '✨', '💯', '🙌'],
  careful: ['📝', '🔍', '🤔', '📎', '⚠️'],
};

/** What a social post scatters through its lines, on top of its style's own. */
export const SOCIAL_EMOJI = ['😭', '🤣', '🙋', '📍', '🥹', '👀', '💯', '🙌', '😂', '🫶'] as const;

const PICTOGRAPH = /\p{Extended_Pictographic}/u;

export function hasEmoji(text: string): boolean {
  return PICTOGRAPH.test(text);
}

/** An emoji in the plan's styles, a fresh one while any are left. */
export function takeEmoji(
  rng: Rng,
  bank: Bank,
  styles: readonly string[],
  extra: readonly string[] = [],
): string {
  const pool = [...styles.flatMap((st) => SPARKLE[st] ?? []), ...extra];
  const all = pool.length > 0 ? pool : (SPARKLE.report ?? ['✅']);
  return bank.take(rng, 'emoji', all, Number.POSITIVE_INFINITY) ?? rng.pick(all);
}

/**
 * An emoji at the end of a canned line. A Chinese full stop gives way to it,
 * "欢迎随时提问😊"; other marks keep their place, "好问题！👍", and English
 * puts a space before it. Lines that hand the text over with a colon, quote
 * blocks and lines that already have an emoji stay as they are.
 */
export function sparkleLine(line: string, emoji: string, gap: string): string {
  const text = line.trimEnd();
  if (text === '' || /[:：]$/u.test(text) || text.startsWith('>') || hasEmoji(text)) return line;
  if (gap === '' && text.endsWith('。')) return `${text.slice(0, -1)}${emoji}`;
  return `${text}${gap}${emoji}`;
}
