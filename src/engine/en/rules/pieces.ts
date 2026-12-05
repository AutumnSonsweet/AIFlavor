import { eligibleSentences } from '../../core/doc';
import type { Rule, Sentence } from '../../core/types';
import { TABLE, TAGS, TITLES, TONES, VERSION_LABELS } from '../data/styles';
import type { EnPlan } from '../plan';
import { fill } from './fill';
import { gist, restate } from './util';

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The two sentences the short version keeps: the first and the last with some substance. */
function shortVersion(sentences: readonly Sentence[]): Sentence[] {
  const a = gist(sentences, 'first');
  let b = gist(sentences, 'last');
  if (b === a) b = [...sentences].reverse().find((s) => s !== a);
  if (!a || !b) return [];
  return [a, b].sort((x, y) => sentences.indexOf(x) - sentences.indexOf(y));
}

/** "sick-day email" as "#SickDayEmail". */
function hashtag(noun: string): string {
  return `#${noun
    .split(/[^A-Za-z]+/)
    .filter((w) => w !== '')
    .map(upperFirst)
    .join('')}`;
}

/**
 * The set pieces a shape brings: a hook and hashtags for a social post, a
 * second, shorter version under the first, and a table nobody asked for.
 */
export const pieces: Rule<EnPlan> = {
  id: 'pieces',
  once: true,
  from: 'medium',
  limit() {
    return 4;
  },
  apply(doc, { rng, plan, bank, dose }) {
    const samples: string[] = [];
    const style = plan.styles[0] ?? 'report';
    if (plan.pieces.includes('title')) {
      const raw = bank.take(rng, 'title', TITLES, 1);
      if (raw) {
        doc.title = fill(raw, plan, dose);
        samples.push(doc.title);
      }
    }
    if (plan.pieces.includes('versions')) {
      const first = doc.paragraphs.find((p) => !p.inert);
      const [a, b] = shortVersion(eligibleSentences(doc));
      // Two sentences run into one, so the short version never repeats a line of the long one.
      const head = a ? restate(a.orig, false) : '';
      const tail = b ? restate(b.orig, true) : '';
      const mark = (b && /[!?]/.exec(b.end)?.[0]) || '.';
      const short = head && tail ? `${head}, and ${tail}${mark}` : '';
      if (first && short) {
        const names = VERSION_LABELS[style] ?? VERSION_LABELS.report ?? ['Formal', 'Concise'];
        const label = (i: 0 | 1) => `**Version ${i + 1}: ${names[i]}**`;
        first.heading = label(0);
        doc.foot.push(`${label(1)}\n${short}`);
        samples.push(label(0), label(1));
      }
    }
    if (plan.pieces.includes('table')) {
      const [k, v] = rng.pick(TABLE.heads);
      const rows = [
        ['Type', upperFirst(plan.topic.noun)],
        ['Goal', upperFirst(plan.topic.intent)],
        ['Tone', TONES[style] ?? TONES.report ?? ''],
        rng.pick(TABLE.extra),
      ];
      const table = [
        rng.pick(TABLE.titles),
        `| ${k} | ${v} |`,
        '| --- | --- |',
        ...rows.map(([a, b]) => `| ${a} | ${b} |`),
      ].join('\n');
      doc.foot.push(table);
      samples.push(table);
    }
    if (plan.pieces.includes('tags')) {
      const tags = [hashtag(plan.topic.noun), plan.topic.tag, ...rng.shuffle(TAGS).slice(0, 2)];
      const line = [...new Set(tags)].join(' ');
      doc.tags.push(line);
      samples.push(line);
    }
    return samples;
  },
};
