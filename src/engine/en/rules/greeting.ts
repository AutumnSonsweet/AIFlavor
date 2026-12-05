import { insertedSentence, makeParagraph } from '../../core/doc';
import type { Rule } from '../../core/types';
import { GREETING_LINES } from '../data/styles';
import type { EnPlan } from '../plan';

/**
 * "Hi Dana," gets the line every chatbot email opens with. In a pinch it takes
 * the place of the opening line.
 */
export const greeting: Rule<EnPlan> = {
  id: 'greeting',
  once: true,
  from: 'light',
  limit() {
    return 1;
  },
  apply(doc, { rng, plan, bank }) {
    if (!plan.greet || doc.paragraphs.length < 2) return [];
    const line = bank.take(rng, 'greeting', GREETING_LINES, 1);
    if (!line) return [];
    doc.paragraphs.splice(1, 0, makeParagraph([insertedSentence(line, '')]));
    return [line];
  },
};
