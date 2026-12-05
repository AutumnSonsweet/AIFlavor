import type { MeterNotes, RawText } from './strings/types';

/** Both languages cap the reading here, leaving a token amount of human. */
const CAP = 99.9;

/** One decimal, never NaN, never above the cap. */
export function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '0.0';
  return Math.min(CAP, Math.max(0, value)).toFixed(1);
}

/** A deadpan line under the number. */
export function noteFor(score: number, notes: MeterNotes): string {
  if (!Number.isFinite(score)) return '';
  if (score >= CAP) return notes.max;
  if (score >= 90) return notes.t90;
  if (score >= 70) return notes.t70;
  if (score >= 40) return notes.t40;
  if (score >= 20) return notes.t20;
  return notes.low;
}

/** The line under the number before anything is added. */
export function rawNoteFor(score: number, notes: RawText): string {
  if (score >= 70) return notes.t70;
  if (score >= 40) return notes.t40;
  if (score >= 20) return notes.t20;
  return notes.low;
}

export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}
