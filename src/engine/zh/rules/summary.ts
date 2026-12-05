import { eligibleSentences } from '../../core/doc';
import { takeEmoji } from '../../core/sparkle';
import type { Rule } from '../../core/types';
import { MORALS, SUMMARY_LEADS, SUMMARY_TEMPLATES } from '../data/styles';
import type { ZhPlan } from '../plan';
import { fill } from './fill';
import { gist, restate } from './util';

export const SECTION_TITLE = '### 总结';
export const RULE_LINE = '---';

/**
 * A summary: 总而言之, 一句话总结, or a whole "### 总结" section, after the text;
 * or the conclusion first, above it. It says the first sentence again, or the
 * last one, or names what the text is: "这份请假条的核心，其实就是礼貌地请个假。"
 */
export const summary: Rule<ZhPlan> = {
  id: 'summary',
  once: true,
  from: 'medium',
  limit() {
    return 1;
  },
  apply(doc, { rng, plan, bank, dose }) {
    const kind = plan.summary;
    if (kind === 'none') return [];
    const top = plan.summaryAt === 'top';
    // Up front, saying the first sentence again would only repeat the line under it.
    const r = rng.next() * (top ? 0.55 : 1);
    const sentences = eligibleSentences(doc);
    let said: string;
    if (r < 0.35) said = fill(rng.pick(SUMMARY_TEMPLATES), plan, dose);
    else if (r < 0.55) said = restate(gist(sentences, 'last')?.orig ?? '');
    else said = restate(gist(sentences, 'first')?.orig ?? '');
    if (!said) return [];
    const leads = top
      ? SUMMARY_LEADS.top
      : kind === 'oneLine'
        ? SUMMARY_LEADS.oneLine
        : SUMMARY_LEADS.recap;
    const lead = bank.take(rng, 'summary', leads, 1);
    if (!lead) return [];
    if (top) {
      const pin = plan.sparkle ? takeEmoji(rng, bank, plan.styles) : '';
      const line = `${pin}${rng.chance(0.5) ? `**${lead}**` : lead}${said}。`;
      doc.top.push(line);
      return [line];
    }
    const line = `${lead}${said}。`;
    if (kind !== 'section') {
      doc.foot.push(line);
      return [line];
    }
    const moral = rng.chance(0.6) ? (bank.take(rng, 'moral', MORALS, 1) ?? '') : '';
    const block = `${SECTION_TITLE}\n${line}${moral}`;
    doc.foot.push(RULE_LINE, block);
    return [block];
  },
};
