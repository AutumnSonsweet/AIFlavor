import { describe, expect, it } from 'vitest';
import type { Rule } from '../../../src/engine/core/types';
import { EN, flavor } from '../../../src/engine/en';
import {
  END,
  FAMILIES,
  GREETING_LINES,
  HEDGES,
  KNOWLEDGE_HEDGE,
  MOTTO,
  OPEN,
  SCENES,
  SUMMARY_LEADS,
  topicOf,
} from '../../../src/engine/en/data/styles';
import { type EnPlan, isEmail } from '../../../src/engine/en/plan';
import { bold } from '../../../src/engine/en/rules/bold';
import { connectors } from '../../../src/engine/en/rules/connectors';
import { emojiList } from '../../../src/engine/en/rules/emojiList';
import { ending } from '../../../src/engine/en/rules/ending';
import { fill, listOf } from '../../../src/engine/en/rules/fill';
import { expand, formal, formalize } from '../../../src/engine/en/rules/formal';
import { greeting } from '../../../src/engine/en/rules/greeting';
import { headings } from '../../../src/engine/en/rules/headings';
import { inserts, lineSentence } from '../../../src/engine/en/rules/inserts';
import { notBut } from '../../../src/engine/en/rules/notBut';
import { opening } from '../../../src/engine/en/rules/opening';
import { hedge, scene } from '../../../src/engine/en/rules/scene';
import { RULE_LINE, summary } from '../../../src/engine/en/rules/summary';
import { calm, tidy } from '../../../src/engine/en/rules/tidy';
import { triad } from '../../../src/engine/en/rules/triad';
import { restate } from '../../../src/engine/en/rules/util';
import { lowerFirst } from '../../../src/engine/en/text';
import { SAMPLES } from '../../../src/samples/en';
import { type RunOptions, runRule } from '../helpers';

const run = (rule: Rule<EnPlan>, text: string, opts: RunOptions<EnPlan> = {}) =>
  runRule(EN, rule, text, opts);

const FOUR =
  'The bus was late again. I walked to work in the rain. My shoes are still wet. The coffee helped a little.';
const LONG = `${FOUR} Then the printer jammed twice. Someone ate my lunch from the fridge. I found it in the bin later. Tomorrow I am taking the train.`;

describe('tidy', () => {
  it('calms shouting and drops lol', () => {
    expect(calm('That was close lol', '!!!')).toEqual({ body: 'That was close', end: '!' });
    expect(calm('Are you serious', '?!')).toEqual({ body: 'Are you serious', end: '?' });
  });

  it('leaves calm sentences and lone laughs alone', () => {
    expect(calm('It was fine', '.')).toEqual({ body: 'It was fine', end: '.' });
    expect(calm('lol', '')).toEqual({ body: 'lol', end: '' });
    expect(run(tidy, 'The lollipop was red.').samples).toEqual([]);
  });
});

describe('connectors', () => {
  it('hands out an ordered family in order, with Finally on the last', () => {
    const { output, samples } = run(connectors, FOUR, {
      limit: 4,
      plan: { families: ['ordinal', 'addOn'] },
    });
    expect(samples).toEqual(['Firstly, ', 'Secondly, ', 'Thirdly, ', 'Finally, ']);
    expect(output).toContain('Secondly, I walked');
    expect(output).toContain('Thirdly, my shoes');
  });

  it('leaves questions alone', () => {
    for (let seed = 0; seed < 20; seed++) {
      const text = 'Can I take you to breakfast? Are you free on Saturday?';
      expect(run(connectors, text, { limit: 5, seed }).output).toBe(text);
    }
  });

  it('pairs On one hand with On the other hand', () => {
    expect(run(connectors, FOUR, { limit: 2, plan: { families: ['pair'] } }).samples).toEqual([
      'On one hand, ',
      'On the other hand, ',
    ]);
  });

  it('never leaves a lone Firstly', () => {
    const { samples } = run(connectors, FOUR, {
      limit: 1,
      plan: { families: ['ordinal', 'plain'] },
    });
    expect(FAMILIES.plain?.items).toContain(samples[0]);
  });

  it('keeps names and I capitalised', () => {
    const { output } = run(connectors, 'Priya knows where it is. I will be back tomorrow.', {
      limit: 2,
      plan: { families: ['addOn'] },
    });
    expect(output).toMatch(/, Priya knows/);
    expect(output).toMatch(/, I will/);
  });

  it('lowercases common words and greetings after a comma, not after a colon', () => {
    const comma = run(connectors, FOUR, { limit: 4, plan: { families: ['addOn'] } });
    expect(comma.output).toMatch(/, (?:the bus|my shoes|the coffee)/);
    expect(comma.output).not.toMatch(/, (?:The|My) /);
    for (const word of ['Hey', 'Hi', 'Well', 'Yes', 'No', 'So', 'Okay', 'Ok', 'Oh']) {
      expect(lowerFirst(`${word}, it was late`)).toBe(`${word.toLowerCase()}, it was late`);
    }
    expect(lowerFirst('OK, fine')).toBe('OK, fine');
    expect(lowerFirst("I'm late")).toBe("I'm late");
    expect(lowerFirst('Priya is late')).toBe('Priya is late');
    const colon = run(connectors, FOUR, { limit: 4, plan: { families: ['plain'] } });
    for (const line of colon.output.split(/(?<=\.) /)) {
      if (/: /.test(line)) expect(line, line).toMatch(/: [A-Z]/);
    }
  });

  it('puts no connector in front of a greeting', () => {
    const text = 'Hey, I am running late. The bus broke down. I will be there at eight.';
    for (let seed = 0; seed < 20; seed++) {
      const { output } = run(connectors, text, { seed, limit: 3 });
      expect(output, output).toMatch(/^Hey, I am running late\./);
    }
  });

  it('skips sentences that already open with a connective', () => {
    expect(run(connectors, 'But I did not go. So I stayed in.', { limit: 5 }).samples).toEqual([]);
  });

  it('is sparse at the medium dose', () => {
    expect(connectors.limit('medium', 8)).toBe(2);
    expect(connectors.limit('light', 4)).toBe(1);
  });
});

describe('formal', () => {
  it('spells contractions out', () => {
    expect(run(formal, "I'm sure we don't need it, and it's fine.").output).toBe(
      'I am sure we do not need it, and it is fine.',
    );
  });

  it("reads 's and 'd from the next word", () => {
    expect(expand("it's", ' been a while')).toBe('it has');
    expect(expand("It's", ' late')).toBe('It is');
    expect(expand("I'd", ' been there')).toBe('I had');
    expect(expand("I'd", ' like that')).toBe('I would');
  });

  it('leaves possessives and quotes alone', () => {
    expect(run(formal, "The dog's bowl is Sam's.").samples).toEqual([]);
    expect(run(formal, 'He said "don\'t go" and left.').samples).toEqual([]);
  });

  it('also reaches the lines the other rules added', () => {
    expect(formalize("Here's a version. I'm here.", [])).toBe('Here is a version. I am here.');
    for (let seed = 0; seed < 20; seed++) {
      const { output } = flavor(FOUR, { dose: 'full', seed });
      expect(output, output).not.toMatch(
        /\b(?:I'm|don't|you're|it's|here's(?! to\b)|can't|won't)\b/i,
      );
    }
  });

  it('keeps the idioms that stop working when spelled out', () => {
    expect(formalize("Here's to growth. Let's break it down.", [])).toBe(
      "Here's to growth. Let's break it down.",
    );
    expect(formalize("Here's the plan, and here's to us.", [])).toBe(
      "Here is the plan, and here's to us.",
    );
    expect(expand("Let's", ' go')).toBeNull();
    for (let seed = 0; seed < 40; seed++) {
      const { output } = flavor(FOUR, { dose: 'full', seed });
      expect(output, output).not.toMatch(/\b(?:here is to|let us)\b/i);
    }
  });

  it('a medium dose keeps contractions everywhere', () => {
    const outputs = Array.from(
      { length: 20 },
      (_, seed) => flavor(FOUR, { dose: 'medium', seed }).output,
    );
    expect(outputs.some((o) => /['’](?:s|re|m|t|ll)\b/.test(o))).toBe(true);
  });
});

describe('greeting', () => {
  it('adds the line every chatbot email opens with', () => {
    const { output, samples } = run(greeting, 'Hi Dana,\nI am out sick today.', { dose: 'medium' });
    expect(GREETING_LINES).toContain(samples[0]);
    expect(output).toBe(`Hi Dana,\n\n${samples[0]}\n\nI am out sick today.`);
  });

  it('needs a salutation on its own line', () => {
    expect(isEmail('Hi Dana,\nI am out.')).toBe(true);
    expect(isEmail('I am out sick today.\nSee you.')).toBe(false);
    expect(isEmail('Hi Dana! I am out sick today.\nSee you.')).toBe(false);
    expect(run(greeting, 'I am out sick today.\nSee you.', { dose: 'medium' }).samples).toEqual([]);
  });
});

describe('scene and hedge', () => {
  it('sets the scene on the first sentence when the plan says so', () => {
    const { output, samples } = run(scene, 'The bus was late. I walked.', {
      plan: { scene: true },
    });
    expect(SCENES).toContain(samples[0]);
    expect(output).toBe(`${samples[0]}the bus was late. I walked.`);
    expect(run(scene, 'The bus was late.', { plan: { scene: false } }).samples).toEqual([]);
    expect(
      run(scene, 'However, the bus was late again.', { plan: { scene: true } }).samples,
    ).toEqual([]);
  });

  it('hedges only in the careful style, and dates time words', () => {
    const careful = run(hedge, 'I have a meeting today. The room is small. We have no snacks.', {
      styles: ['careful'],
      limit: 3,
    });
    expect(careful.samples).toContain(KNOWLEDGE_HEDGE);
    for (const s of careful.samples) expect([...HEDGES, KNOWLEDGE_HEDGE]).toContain(s);
    expect(run(hedge, FOUR, { styles: ['report'] }).samples).toEqual([]);
  });
});

describe('notBut', () => {
  const on = { plan: { rewrite: true } };

  it('rewrites X is Y into "not just Y, but ..."', () => {
    const { output } = run(notBut, "This soup is my grandmother's recipe.", on);
    expect(output).toMatch(/^This soup is not just my grandmother's recipe, but a .+\.$/);
  });

  it('stops at the end of the clause', () => {
    const { output } = run(notBut, 'The view was a wall of fog, and we laughed.', on);
    expect(output).toMatch(/^The view was not just a wall of fog, but a [^,]+, and we laughed\.$/);
  });

  it('leaves negations, places, questions and progressives alone', () => {
    for (const text of [
      'There is no good excuse.',
      'The slides are in the shared folder.',
      'Is this your bag?',
      'She was sitting on the steps.',
      'It is not just a phase.',
      'He is very tired today.',
    ]) {
      expect(run(notBut, text, on).samples, text).toEqual([]);
    }
  });

  it('stays out when the plan has no rewrites', () => {
    expect(
      run(notBut, "This soup is my grandmother's recipe.", { plan: { rewrite: false } }).samples,
    ).toEqual([]);
  });
});

describe('triad, headings, emoji lists, bold', () => {
  it('drops a list of three in after a sentence', () => {
    const { output, samples } = run(triad, LONG, { plan: { triad: true } });
    expect(samples[0]).toMatch(/, .+, and/);
    expect(output).toContain(`${samples[0]}.`);
    expect(output).not.toMatch(/\.\S/);
    expect(run(triad, LONG, { plan: { triad: false } }).samples).toEqual([]);
  });

  it('cuts a long paragraph into bold numbered sections', () => {
    expect(run(headings, LONG, { plan: { structure: true } }).output).toMatch(/^\*\*1\. .+\*\*\n/);
    expect(run(headings, LONG, { plan: { structure: false } }).samples).toEqual([]);
  });

  it('turns a paragraph into an emoji list', () => {
    const { output } = run(emojiList, FOUR, { plan: { emoji: true } });
    expect(output.split('\n')).toHaveLength(4);
    expect(run(emojiList, FOUR, { plan: { emoji: false } }).samples).toEqual([]);
  });

  it('bolds the words it is proudest of, in the showy styles', () => {
    const text = 'This is a crucial step. The view was breathtaking.';
    expect(run(bold, text, { styles: ['report'] }).output).toContain('**crucial**');
    expect(run(bold, text, { styles: ['poetic'], plan: { structure: false } }).samples).toEqual([]);
  });
});

describe('opening', () => {
  it('adds nothing when the plan opens with the text itself', () => {
    expect(run(opening, FOUR, { plan: { open: [] } }).samples).toEqual([]);
  });

  it('puts the chosen kinds on one line, thinking aloud first', () => {
    const { doc } = run(opening, FOUR, { plan: { open: ['restate', 'think', 'comfort'] } });
    expect(doc.head).toHaveLength(2);
    expect(doc.head[0]?.startsWith('> ')).toBe(true);
    expect(doc.head[1]).toMatch(/:$/);
  });

  it('only praises a question when there is one', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { samples } = run(opening, FOUR, { seed, plan: { open: ['praise'], asks: false } });
      expect(samples[0]).not.toMatch(/question/i);
      expect((OPEN.praise ?? []).map((l) => l.replace('{noun}', 'message'))).toContain(samples[0]);
    }
  });

  it('never hands the text over with two colons', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { doc } = run(opening, FOUR, { seed, plan: { open: ['announce', 'restate'] } });
      expect((doc.head.join(' ').match(/:(?:\s|$)/g) ?? []).length).toBeLessThanOrEqual(1);
    }
  });

  it('hands the text over last: nothing follows the colon on the opening line', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { doc } = run(opening, FOUR, { seed, plan: { open: ['blunt', 'announce'] } });
      const line = doc.head[doc.head.length - 1] ?? '';
      expect(line, line).not.toMatch(/:\s+\S/);
    }
  });

  it('lists adjectives with an Oxford comma', () => {
    expect(listOf(['clear', 'direct', 'honest'])).toBe('clear, direct, and honest');
    expect(listOf(['clear', 'direct'])).toBe('clear and direct');
  });

  it('makes the article in a canned line agree with the noun it is given', () => {
    const topic = (noun: string) =>
      ({ topic: { noun, intent: '', feel: '' } }) as unknown as EnPlan;
    const line = "It's not just a {noun}. It's a statement.";
    expect(fill(line, topic('apology'), 'medium')).toBe(
      "It's not just an apology. It's a statement.",
    );
    expect(fill(line, topic('love note'), 'medium')).toBe(
      "It's not just a love note. It's a statement.",
    );
  });
});

describe('summary and ending', () => {
  it('says the first real sentence again', () => {
    const text = `Hey! The bus was late again this morning. ${FOUR}`;
    const { output } = run(summary, text, { plan: { summary: 'recap' } });
    const said = 'the bus was late again this morning.';
    expect(SUMMARY_LEADS.recap.some((l) => output.endsWith(`${l}${said}`))).toBe(true);
  });

  it('can be a one-liner or a whole section', () => {
    const one = run(summary, FOUR, { plan: { summary: 'oneLine' } });
    expect(SUMMARY_LEADS.oneLine.some((l) => one.output.includes(l))).toBe(true);
    const section = run(summary, FOUR, { plan: { summary: 'section' } });
    expect(section.doc.foot[0]).toBe(RULE_LINE);
    expect(section.doc.foot[1]).toMatch(/^### /);
    expect(run(summary, FOUR, { plan: { summary: 'none' } }).samples).toEqual([]);
  });

  it('cuts a long sentence at a comma', () => {
    const long = `${'word '.repeat(10)}then, ${'more '.repeat(20)}`;
    expect(restate(long)).toBe(`${'word '.repeat(10)}then`);
  });

  it('drops a leading "Hey," and lowercases only after a comma lead', () => {
    expect(restate("Hey, I can't make it to dinner tonight")).toBe(
      "I can't make it to dinner tonight",
    );
    expect(restate('Hi Sam, the slides are in the folder')).toBe('the slides are in the folder');
    expect(restate('Okay so, the sign said two hours')).toBe('the sign said two hours');
    expect(restate('The sign said two hours', false)).toBe('The sign said two hours');
    expect(restate('Well, the sign said two hours', false)).toBe('The sign said two hours');
    expect(restate('Hey', false)).toBe('Hey');
    const text = "Hey, I can't make it to dinner tonight. Work ran late again. Can we do Friday?";
    let first = 0;
    for (const kind of ['recap', 'oneLine', 'section'] as const) {
      for (let seed = 0; seed < 12; seed++) {
        const { samples } = run(summary, text, { seed, plan: { summary: kind } });
        const line = samples.join(' ');
        expect(line, line).not.toMatch(/(?:, |: )Hey\b/);
        // When it says the first sentence again, "Hey," is gone and "I" keeps its capital.
        if (/can't make it/.test(line)) {
          expect(line, line).toMatch(/(?:, |: )I can't make it/);
          first++;
        }
      }
    }
    expect(first).toBeGreaterThan(0);
  });

  it('keeps the capital after a colon lead, and goes lowercase after a comma', () => {
    const text = `The bus was late again this morning. ${FOUR}`;
    let first = 0;
    for (let seed = 0; seed < 30; seed++) {
      const one =
        run(summary, text, { seed, plan: { summary: 'oneLine', summaryAt: 'bottom' } })
          .samples[0] ?? '';
      expect(one, one).toMatch(/^[^:]+: [A-Z]/);
      if (/: The bus was late again this morning\.$/.test(one)) first++;
      const bottom = { summary: 'recap', summaryAt: 'bottom' } as const;
      const recap = run(summary, text, { seed, plan: bottom }).samples[0] ?? '';
      expect(recap, recap).toMatch(/^[A-Z][a-z ]+, (?:[a-z]|I\b)/);
    }
    expect(first).toBeGreaterThan(0);
  });

  it('can give the conclusion first, above the text', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { doc, output, samples } = run(
        summary,
        `The bus was late again this morning. ${FOUR}`,
        {
          seed,
          plan: { summary: 'oneLine', summaryAt: 'top' },
        },
      );
      expect(doc.top).toEqual(samples);
      expect(output.startsWith(samples[0] ?? '-')).toBe(true);
      // Never the first sentence, which comes right under it.
      expect(samples[0]).not.toContain('The bus was late');
    }
  });

  it('writes the chosen endings in order, mottos in the style’s voice', () => {
    const { samples } = run(ending, FOUR, {
      dose: 'medium',
      styles: ['blunt'],
      plan: { end: ['motto', 'offer'] },
    });
    expect(MOTTO.blunt).toContain(samples[0]);
    expect(END.offer).toContain(samples[1]);
    expect(run(ending, FOUR, { dose: 'medium', plan: { end: [] } }).samples).toEqual([]);
  });
});

describe('inserts', () => {
  it('makes a sentence that ends properly', () => {
    expect(lineSentence('Let that sink in.').end).toBe('. ');
    expect(lineSentence("And honestly? That's rare.").body).toBe("And honestly? That's rare");
  });

  it('never repeats a line and never confesses below the full pack', () => {
    for (let seed = 0; seed < 30; seed++) {
      const medium = run(inserts, `${LONG}\n${LONG}`, {
        dose: 'medium',
        seed,
        styles: ['careful'],
      });
      expect(new Set(medium.samples).size).toBe(medium.samples.length);
      expect(medium.output).not.toMatch(/As an AI/);
      expect(medium.output).not.toMatch(/\.\S|\s\./);
    }
  });
});

describe('topic', () => {
  const TEXT =
    "Hey, I can't make it to dinner tonight. Work ran late and I'm still at the office. Can we do Friday instead?";

  it('names the sample texts by their kind', () => {
    const nouns = SAMPLES.map((s) => topicOf(s.text, isEmail(s.text)).noun);
    expect(nouns).toEqual(['sick-day email', 'apology', 'love note', 'post']);
  });

  it('falls back to a neutral noun when one keyword is all there is', () => {
    expect(topicOf(TEXT, false).noun).toBe('message');
    expect(topicOf('Dinner was great.', false).noun).toBe('message');
    expect(topicOf('Hi team,\n\nThe meeting moved.', true).noun).toBe('email');
    expect(
      topicOf('The client moved the deadline, so the launch slides need work.', false).noun,
    ).toBe('work update');
  });

  it('never calls an unclear text a post', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { output } = flavor(TEXT, { dose: 'full', seed });
      expect(output, output).not.toMatch(/\b(?:a|this|your) (?:post|work update|apology)\b/);
      expect(output, output).not.toMatch(/(?:, |: )Hey\b|\bhey, I\b/);
      expect(output, output).not.toMatch(/\b(?:that|, ) ?can we\b/i);
    }
  });
});

describe('the bottom of a full pack', () => {
  it('never opens two closing lines with the same "Overall," or "In summary,"', () => {
    for (const s of SAMPLES) {
      for (let seed = 0; seed < 30; seed++) {
        const { output } = flavor(s.text, { dose: 'full', seed });
        const leads = output
          .split('\n')
          .map(
            (l) =>
              /^(In summary|In conclusion|Overall|All in all|Ultimately|In short),/.exec(l)?.[1],
          )
          .filter((l) => l !== undefined);
        expect(new Set(leads).size, output).toBe(leads.length);
      }
    }
  });
});
