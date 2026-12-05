import { eligibleSentences } from '../../core/doc';
import { takeEmoji } from '../../core/sparkle';
import type { Rule } from '../../core/types';
import { MORALS, SECTION_TITLES, SUMMARY_LEADS, SUMMARY_TEMPLATES } from '../data/styles';
import type { EnPlan } from '../plan';
import { lowerFirst } from '../text';
import { fill } from './fill';
import { gist, restate } from './util';

export const RULE_LINE = '---';

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A summary: "In summary,", "TL;DR:", or a whole "### Conclusion" section, after
 * the text; or the conclusion first, above it. It says the first sentence again,
 * or the last one, or names what the text is: "this is a clear, sincere, and
 * thoughtful apology."
 */
export const summary: Rule<EnPlan> = {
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
    const leads = top
      ? SUMMARY_LEADS.top
      : kind === 'oneLine'
        ? SUMMARY_LEADS.oneLine
        : SUMMARY_LEADS.recap;
    const lead = bank.take(rng, 'summary', leads, 1);
    if (!lead) return [];
    // After "In summary, " the sentence goes on in lowercase; after "TL;DR: " it starts afresh.
    const lower = !lead.trimEnd().endsWith(':');
    // Up front, saying the first sentence again would only repeat the line under it.
    const r = rng.next() * (top ? 0.55 : 1);
    const sentences = eligibleSentences(doc);
    let said: string;
    if (r < 0.35) {
      const named = fill(rng.pick(SUMMARY_TEMPLATES), plan, dose);
      said = lower ? lowerFirst(named) : upperFirst(named);
    } else {
      said = restate(gist(sentences, r < 0.55 ? 'last' : 'first')?.orig ?? '', lower);
    }
    if (!said) return [];
    const line = `${lead}${said}.`;
    if (top) {
      const pin = plan.sparkle ? `${takeEmoji(rng, bank, plan.styles)} ` : '';
      const name = lead.trimEnd();
      const shown = rng.chance(0.5) ? `**${name}** ${line.slice(lead.length)}` : line;
      doc.top.push(`${pin}${shown}`);
      return [`${pin}${shown}`];
    }
    if (kind !== 'section') {
      doc.foot.push(line);
      return [line];
    }
    const moral = rng.chance(0.6) ? (bank.take(rng, 'moral', MORALS, 1) ?? '') : '';
    const block = `${rng.pick(SECTION_TITLES)}\n${line}${moral ? ` ${moral}` : ''}`;
    doc.foot.push(RULE_LINE, block);
    return [block];
  },
};
