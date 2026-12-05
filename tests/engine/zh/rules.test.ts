import { describe, expect, it } from 'vitest';
import { insertBudget } from '../../../src/engine/core/rules';
import { flavor, ZH } from '../../../src/engine/zh';
import {
  END,
  FAMILIES,
  HEDGES,
  KNOWLEDGE_HEDGE,
  MOTTO,
  OPEN,
  SCENES,
  SUMMARY_LEADS,
  topicOf,
} from '../../../src/engine/zh/data/styles';
import { connectors } from '../../../src/engine/zh/rules/connectors';
import { emojiList } from '../../../src/engine/zh/rules/emojiList';
import { ending } from '../../../src/engine/zh/rules/ending';
import { headings } from '../../../src/engine/zh/rules/headings';
import { inserts } from '../../../src/engine/zh/rules/inserts';
import { notBut } from '../../../src/engine/zh/rules/notBut';
import { opening } from '../../../src/engine/zh/rules/opening';
import { dropParticles, particles } from '../../../src/engine/zh/rules/particles';
import { hedge, scene } from '../../../src/engine/zh/rules/scene';
import { RULE_LINE, SECTION_TITLE, summary } from '../../../src/engine/zh/rules/summary';
import { calmEnd, collapseRepeats, spaceOut, tidy } from '../../../src/engine/zh/rules/tidy';
import { triad } from '../../../src/engine/zh/rules/triad';
import { restate } from '../../../src/engine/zh/rules/util';
import { SAMPLES } from '../../../src/samples/zh';
import { runRule } from '../helpers';

const FOUR = '今天起得很早。去楼下买了豆浆。回来发现钥匙忘带了。在门口坐了半小时。';
const LONG = `${FOUR}后来邻居借了我梯子。我从阳台翻了进去。结果发现钥匙就在门口鞋柜上。这一天过得真够呛。`;
const none = () => '';

describe('tidy (D1, D2, D5)', () => {
  it('spaces out Latin letters and digits next to Chinese', () => {
    expect(spaceOut('我用iPhone拍的', none)).toBe('我用 iPhone 拍的');
    expect(spaceOut('今天走了3公里', none)).toBe('今天走了 3 公里');
  });

  it('leaves text without Latin letters as it is', () => {
    expect(spaceOut('今天天气不错', none)).toBe('今天天气不错');
    expect(spaceOut('iPhone and Android', none)).toBe('iPhone and Android');
  });

  it('calms runs of end marks down to one', () => {
    expect(calmEnd('！！！')).toBe('！');
    expect(calmEnd('？？')).toBe('？');
    expect(calmEnd('?!')).toBe('？');
    expect(calmEnd('～～')).toBe('。');
    expect(calmEnd('。')).toBe('。');
  });

  it('collapses runs of three or more', () => {
    expect(collapseRepeats('哈哈哈哈笑死')).toBe('哈哈笑死');
    expect(collapseRepeats('好好好')).toBe('好');
    expect(collapseRepeats('好好休息')).toBe('好好休息');
  });

  it('works on whole sentences at the full dose', () => {
    expect(runRule(ZH, tidy, '我买了2斤苹果！！！').output).toBe('我买了 2 斤苹果！');
  });
});

describe('particles (A3)', () => {
  it('drops the particle at the end of a statement', () => {
    expect(dropParticles('今天好累啊', false)).toBe('今天好累');
    expect(dropParticles('快点来呀，等你呢', false)).toBe('快点来，等你');
  });

  it('keeps question particles and words that end in one', () => {
    expect(dropParticles('你去哪儿呢', true)).toBe('你去哪儿呢');
    expect(dropParticles('哎呀', false)).toBe('哎呀');
    expect(dropParticles('你干嘛', false)).toBe('你干嘛');
  });

  it('drops laughter', () => {
    expect(dropParticles('哈哈，今天放假', false)).toBe('今天放假');
    expect(dropParticles('他摔了一跤呵呵呵', false)).toBe('他摔了一跤');
  });

  it('never empties a sentence', () => {
    expect(runRule(ZH, particles, '哈哈哈。').output).toBe('哈哈哈。');
  });
});

describe('connectors', () => {
  it('hands out an ordered family in order, 最后 on the last', () => {
    const { samples } = runRule(ZH, connectors, FOUR, {
      limit: 4,
      plan: { families: ['ordinal', 'addOn'] },
    });
    expect(samples).toEqual(['首先，', '其次，', '再次，', '最后，']);
  });

  it('also counts 第一, 第二 and pairs 一方面 with 另一方面', () => {
    expect(
      runRule(ZH, connectors, FOUR, { limit: 2, plan: { families: ['number'] } }).samples,
    ).toEqual(['第一，', '第二，']);
    expect(
      runRule(ZH, connectors, FOUR, { limit: 2, plan: { families: ['pair'] } }).samples,
    ).toEqual(['一方面，', '另一方面，']);
  });

  it('never gives a lone 首先: one connector comes from a loose family', () => {
    const { samples } = runRule(ZH, connectors, FOUR, {
      limit: 1,
      plan: { families: ['ordinal', 'view'] },
    });
    expect(samples).toHaveLength(1);
    expect(FAMILIES.view?.items).toContain(samples[0]);
  });

  it('never repeats a loose connector', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { samples } = runRule(ZH, connectors, LONG, {
        seed,
        limit: 6,
        plan: { families: ['addOn'] },
      });
      expect(new Set(samples).size).toBe(samples.length);
    }
  });

  it('is sparse: about one sentence in four at the medium dose', () => {
    expect(connectors.limit('medium', 8)).toBe(2);
    expect(connectors.limit('medium', 40)).toBe(10);
    expect(connectors.limit('light', 4)).toBe(1);
  });

  it('leaves questions alone', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { output } = runRule(ZH, connectors, '你明天来吗？我们几点见？', { limit: 5, seed });
      expect(output).toBe('你明天来吗？我们几点见？');
    }
  });

  it('skips sentences that already open with a connective', () => {
    expect(runRule(ZH, connectors, '但是我不想去。所以我没去。', { limit: 5 }).samples).toEqual([]);
  });
});

describe('scene and hedge', () => {
  it('sets the scene on the first sentence when the plan says so', () => {
    const on = runRule(ZH, scene, FOUR, { plan: { scene: true } });
    expect(SCENES).toContain(on.samples[0]);
    expect(on.output.startsWith(on.samples[0] ?? '?')).toBe(true);
    expect(runRule(ZH, scene, FOUR, { plan: { scene: false } }).samples).toEqual([]);
  });

  it('hedges only in the careful style, and dates time words', () => {
    const careful = runRule(ZH, hedge, '今天下午开会。会议很长。大家都很累。', {
      styles: ['careful'],
      limit: 3,
    });
    expect(careful.samples).toContain(KNOWLEDGE_HEDGE);
    for (const s of careful.samples) expect([...HEDGES, KNOWLEDGE_HEDGE]).toContain(s);
    expect(runRule(ZH, hedge, FOUR, { styles: ['report'] }).samples).toEqual([]);
  });
});

describe('notBut', () => {
  it('rewrites X是Y into 不仅仅是…更是…', () => {
    const { output } = runRule(ZH, notBut, '这碗面是我妈妈的拿手菜。', { plan: { rewrite: true } });
    expect(output).toMatch(/^这碗面不仅仅是我妈妈的拿手菜，更是.+。$/);
  });

  it('leaves 是 alone when it is part of another word or not a copula', () => {
    for (const s of [
      '但是我不想去。',
      '他就是这样。',
      '是否要去还没定。',
      '这是的。',
      '不是我。',
    ]) {
      expect(runRule(ZH, notBut, s, { plan: { rewrite: true } }).samples).toEqual([]);
    }
  });

  it('stays out when the plan has no rewrites', () => {
    expect(
      runRule(ZH, notBut, '这碗面是我妈妈的拿手菜。', { plan: { rewrite: false } }).samples,
    ).toEqual([]);
  });
});

describe('triad, headings, emoji lists', () => {
  it('drops in a three-part line only when the plan has one', () => {
    const on = runRule(ZH, triad, LONG, { plan: { triad: true } });
    expect(on.samples.length).toBeGreaterThan(0);
    expect(on.output).toContain(`${on.samples[0]}。`);
    expect(runRule(ZH, triad, LONG, { plan: { triad: false } }).samples).toEqual([]);
  });

  it('cuts a long paragraph into bold numbered sections', () => {
    const { output } = runRule(ZH, headings, LONG, { plan: { structure: true } });
    expect(output).toMatch(/^\*\*1\. .+\*\*\n/);
    expect(output).toContain('**2. ');
    expect(runRule(ZH, headings, LONG, { plan: { structure: false } }).samples).toEqual([]);
    expect(runRule(ZH, headings, '只有一句话。', { plan: { structure: true } }).samples).toEqual(
      [],
    );
  });

  it('turns a paragraph into an emoji list', () => {
    const { output } = runRule(ZH, emojiList, FOUR, { plan: { emoji: true } });
    expect(output.split('\n')).toHaveLength(4);
    expect(runRule(ZH, emojiList, FOUR, { plan: { emoji: false } }).samples).toEqual([]);
  });
});

describe('opening', () => {
  it('adds nothing when the plan opens with the text itself', () => {
    expect(runRule(ZH, opening, FOUR, { plan: { open: [] } }).samples).toEqual([]);
  });

  it('puts a line from the chosen kind on top', () => {
    const { output, samples } = runRule(ZH, opening, FOUR, { plan: { open: ['praise'] } });
    expect(OPEN.praise).toContain(samples[0]);
    expect(output.startsWith(`${samples[0]}\n\n`)).toBe(true);
  });

  it('thinks aloud in a quote block first and says the request back last', () => {
    const { doc } = runRule(ZH, opening, FOUR, { plan: { open: ['restate', 'think', 'comfort'] } });
    expect(doc.head[0]?.startsWith('> ')).toBe(true);
    expect(doc.head).toHaveLength(3);
    expect(doc.head[2]).toMatch(/[：:]$/);
  });

  it('never hands the text over with two colons', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { doc } = runRule(ZH, opening, FOUR, { seed, plan: { open: ['announce', 'restate'] } });
      expect(doc.head.filter((b) => /[：:]$/.test(b)).length).toBeLessThanOrEqual(1);
    }
  });

  it('fills in what the text is about', () => {
    const { output } = runRule(ZH, opening, '老师您好，我明天想请一天假。家里有点事。', {
      plan: { open: ['restate'] },
      seed: 3,
    });
    expect(output).not.toMatch(/\{[a-z]+\}/);
  });
});

describe('summary', () => {
  it('says the first or the last real sentence again, or names what the text is', () => {
    const text = `啊呀！今天早上起得特别早。${FOUR}`;
    const seen = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const { output, samples } = runRule(ZH, summary, text, {
        seed,
        plan: { summary: 'recap', summaryAt: 'bottom' },
      });
      expect(samples).toHaveLength(1);
      const line = samples[0] ?? '';
      expect(output.endsWith(line)).toBe(true);
      const lead = SUMMARY_LEADS.recap.find((l) => line.startsWith(l));
      expect(lead, line).toBeDefined();
      const said = line.slice(lead?.length ?? 0, -1);
      if (said === '今天早上起得特别早') seen.add('first');
      else if (said === '在门口坐了半小时') seen.add('last');
      else {
        expect(said, line).toMatch(/这段文字|一段[^。]*文字/);
        seen.add('named');
      }
    }
    expect([...seen].sort()).toEqual(['first', 'last', 'named']);
  });

  it('can give the conclusion first, above the text', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { doc, output, samples } = runRule(ZH, summary, FOUR, {
        seed,
        plan: { summary: 'oneLine', summaryAt: 'top' },
      });
      expect(doc.top).toEqual(samples);
      expect(doc.foot).toEqual([]);
      expect(output.startsWith(samples[0] ?? '-')).toBe(true);
      const line = (samples[0] ?? '').replace(/\*\*/g, '');
      expect(
        SUMMARY_LEADS.top.some((l) => line.startsWith(l)),
        line,
      ).toBe(true);
      // Never the first sentence, which comes right under it.
      expect(line).not.toContain('今天起得很早');
    }
  });

  it('can be a one-liner or a whole section', () => {
    const one = runRule(ZH, summary, FOUR, { plan: { summary: 'oneLine' } });
    expect(SUMMARY_LEADS.oneLine.some((l) => one.output.includes(l))).toBe(true);
    const section = runRule(ZH, summary, FOUR, { plan: { summary: 'section' } });
    expect(section.doc.foot[0]).toBe(RULE_LINE);
    expect(section.doc.foot[1]?.startsWith(`${SECTION_TITLE}\n`)).toBe(true);
    expect(runRule(ZH, summary, FOUR, { plan: { summary: 'none' } }).samples).toEqual([]);
  });

  it('cuts a very long sentence at a comma', () => {
    const long = `${'我'.repeat(30)}，${'你'.repeat(40)}`;
    expect(restate(long)).toBe('我'.repeat(30));
  });
});

describe('ending', () => {
  it('writes the chosen endings in order', () => {
    const { samples } = runRule(ZH, ending, FOUR, {
      dose: 'medium',
      plan: { end: ['disclaimer', 'offer'] },
    });
    expect(END.disclaimer).toContain(samples[0]);
    expect(END.offer).toContain(samples[1]);
  });

  it('takes a motto in the voice of the style', () => {
    const { samples } = runRule(ZH, ending, FOUR, {
      dose: 'medium',
      styles: ['poetic'],
      plan: { end: ['motto'] },
    });
    expect(MOTTO.poetic).toContain(samples[0]);
  });

  it('can end with nothing at all', () => {
    expect(runRule(ZH, ending, FOUR, { dose: 'medium', plan: { end: [] } }).samples).toEqual([]);
  });
});

describe('inserts', () => {
  it('a pinch adds none, then about one per four sentences', () => {
    expect(insertBudget('light', 8)).toBe(0);
    expect(insertBudget('medium', 8)).toBe(2);
    expect(insertBudget('full', 10)).toBe(4);
  });

  it('never repeats a line and keeps paragraph-end lines for the full pack', () => {
    for (let seed = 0; seed < 30; seed++) {
      const medium = runRule(ZH, inserts, `${LONG}\n${LONG}`, { dose: 'medium', seed });
      expect(new Set(medium.samples).size).toBe(medium.samples.length);
      const full = runRule(ZH, inserts, `${LONG}\n${LONG}`, { dose: 'full', seed });
      expect(new Set(full.samples).size).toBe(full.samples.length);
      expect(full.samples.length).toBeLessThanOrEqual(insertBudget('full', 16));
    }
  });

  it('only owns up to being an AI in a full pack', () => {
    const selfie = /作为一个/;
    for (let seed = 0; seed < 30; seed++) {
      const { output } = runRule(ZH, inserts, LONG, { dose: 'medium', seed, styles: ['careful'] });
      expect(output.match(selfie)).toBeNull();
    }
  });
});

describe('topic', () => {
  const OVERTIME = '今天加班到十点，晚饭都没吃上。回家路上下雨了，伞还忘在公司。算了，明天再说吧。';

  it('names the sample texts by their kind', () => {
    const nouns = SAMPLES.map((s) => topicOf(s.text).noun);
    expect(nouns).toEqual(['请假条', '检讨', '表白', '日常分享']);
  });

  it('falls back to a neutral noun when one keyword is all there is', () => {
    expect(topicOf(OVERTIME)).toMatchObject({ noun: '文字', unit: '段' });
    expect(topicOf('明天要开会。').noun).toBe('文字');
    expect(topicOf('周报写完了，项目下周上线，会议纪要发群里了。').noun).toBe('工作汇报');
  });

  it('never calls an unclear text a report', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { output } = flavor(OVERTIME, { dose: 'full', seed });
      expect(output, output).not.toMatch(/工作汇报|日常分享/);
      expect(output, output).not.toMatch(/这份文字|一份文字/);
    }
  });
});
