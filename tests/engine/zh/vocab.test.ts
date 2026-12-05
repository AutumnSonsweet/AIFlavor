import { describe, expect, it } from 'vitest';
import { ZH } from '../../../src/engine/zh';
import { DEGREE, EMOTION, SLANG, type SwapEntry, VOCAB } from '../../../src/engine/zh/data/vocab';
import {
  degree,
  emotion,
  replacementFor,
  SWAP_RATE,
  slang,
  swapRule,
  vocab,
} from '../../../src/engine/zh/rules/swap';
import { runRule } from '../helpers';

/** One sentence per entry where the word should be swapped. */
const CASES: Record<string, string> = {
  非常重要: '这件事非常重要。',
  特别重要: '睡眠特别重要。',
  很重要: '早饭很重要。',
  问题: '这个问题我想了一晚上。',
  方法: '换个方法再来。',
  办法: '总会有办法的。',
  很多: '他养了很多猫。',
  许多: '路边开了许多花。',
  但是: '饭做好了，但是没人吃。',
  可是: '我想去，可是下雨了。',
  所以: '下雨了，所以没去。',
  因为: '因为堵车，我迟到了。',
  我觉得: '我觉得这碗面太咸。',
  我认为: '我认为他说得对。',
  想法: '我有个想法。',
  发现: '我发现钥匙丢了。',
  思路: '换个思路。',
  经验: '他做饭很有经验。',
  做法: '这种做法不对。',
  喜欢: '我喜欢下雨天。',
  谢谢: '谢谢你的伞。',
  很抱歉: '很抱歉来晚了。',
  对不起: '对不起，是我忘了。',
  以后: '以后早点睡。',
  今后: '今后少熬夜。',
  总之: '总之先吃饭。',
  其实: '其实我没生气。',
  一起: '我们一起走。',
  计划: '周末的计划泡汤了。',
  机会: '这是个好机会。',
  变化: '他变化挺大。',
  变化很快: '天气变化很快。',
  发展很快: '这座城市发展很快。',
  改变: '这本书改变了我。',
  结合: '把两种做法结合起来。',
  全面: '我们要全面了解情况。',
  努力: '我会努力的。',
  帮助: '你帮助了我。',
  帮忙: '能帮忙搬个箱子吗？',
  总结: '我来总结一下。',
  反思: '我反思了一晚上。',
  讨论: '我们讨论一下。',
  商量: '跟你商量个事。',
  沟通: '我们得沟通一下。',
  主要: '主要是太困了。',
  重点: '重点在后面。',
  完成: '作业完成了。',
  解决: '这事我来解决。',
  学习: '他在学习做饭。',
  加油: '明天考试，加油。',
  有点儿: '外面有点儿冷。',
  有点: '今天有点累。',
  可能: '可能要下雨。',
  很有意思: '这本书很有意思。',
  不错: '这家店不错。',
  马上: '我马上到。',
  尽快: '请尽快回复。',
  好好: '好好休息。',
  简单来说: '简单来说就是没钱。',
  一定要: '你一定要来。',
  能力: '他能力很强。',
  错误: '这是我的错误。',
  原因: '原因不明。',
  提高: '成绩提高了。',
  提升: '体能提升了。',
  改进: '还有地方要改进。',
  优化: '流程还能优化。',
  特别: '今天特别冷。',
  联系: '有事联系我。',
  知道: '我知道了。',
  现在: '现在几点了。',
  目前: '目前还没消息。',
  一些: '买了一些菜。',
  感觉: '感觉要感冒了。',
  打算: '我打算辞职。',
  顺便: '顺便买瓶水。',
  检查: '出门前检查一下门窗。',
  心情: '心情不好。',
  一直: '他一直没回消息。',
  了解: '我想了解一下。',
  积累: '这些年积累了不少。',
  整理: '我把照片整理了一下。',
  分析: '我们来分析一下。',
  详细: '他讲得很详细。',
  注意事项: '出发前看看注意事项。',
  接受: '我接受这个结果。',
  优势: '这是我们的优势。',
  省钱: '自己做饭能省钱。',
  起作用: '这个药起作用了。',
  有用的: '这是条有用的消息。',
  明显: '效果很明显。',
  算是: '这算是个好结果。',
  多方面: '原因是多方面的。',
  关注: '谢谢大家关注。',
  看到: '我看到你的消息了。',
  有好有坏: '这件事有好有坏。',
  实现: '愿望实现了。',
  加强: '还要加强锻炼。',
  完善: '方案还要完善。',
  参与: '欢迎大家参与。',
  尝试: '我想尝试一下。',
  保证: '我保证准时到。',
  流程: '报销流程太长了。',
  配合: '谢谢你的配合。',
  整体规划: '先做个整体规划。',
  聊聊: '有空一起聊聊。',
  研究: '我研究了一下菜单。',
  有关: '这跟你有关。',
  越来越好: '日子会越来越好。',
  影响很大: '这件事对我影响很大。',
  很大的影响: '这对我有很大的影响。',
  体现: '这体现了他的用心。',
  包含: '套餐包含早餐。',
  补上: '缺的课要补上。',
  弄清楚: '先把账弄清楚。',
  讲清楚: '你得把话讲清楚。',
  说说: '你说说看。',
  搞定: '这事我来搞定。',
  靠谱: '他做事很靠谱。',
  收尾: '项目快收尾了。',
  落实: '这件事要落实到人。',
  说法: '对外的说法要统一。',
  这次: '这次就算了。',
  这一步: '这一步最难。',
  找出来: '把错字找出来。',
  补充一下: '我补充一下。',
  决定: '我决定辞职。',
  回忆: '那是一段回忆。',
  缘分: '这就是缘分。',
  默契: '我们很有默契。',
  纠结: '我很纠结。',
  反复: '他反复看了三遍。',
  睡不着: '昨晚睡不着。',
  越来越乱: '房间越来越乱。',
  背景: '他的背景很复杂。',
  天生的: '他是天生的乐天派。',
  明白: '我明白你的意思。',
  开心: '今天很开心。',
  高兴: '见到你很高兴。',
  难过: '他走了，我很难过。',
  伤心: '她哭得很伤心。',
  生气: '妈妈生气了。',
  气死我了: '真是气死我了。',
  气死了: '快被他气死了。',
  烦死了: '作业多得烦死了。',
  累死了: '今天累死了。',
  好烦: '下雨天好烦。',
  郁闷: '最近有点郁闷。',
  害怕: '我怕黑，也害怕打雷。',
  激动: '我太激动了。',
  想哭: '看完电影我想哭。',
  哭了: '他听完就哭了。',
  笑死我了: '这个视频笑死我了。',
  笑死: '笑死，猫把自己关进了柜子。',
  无语: '我真的无语。',
  咋办: '钥匙丢了咋办。',
  咋整: '这下咋整。',
  咋了: '你咋了。',
  咋: '你咋不说话。',
  啥: '你在干啥。',
  木有: '我木有钱。',
  神马: '这是神马东西。',
  灰常: '今天灰常热。',
  肿么: '这可肿么办。',
  酱紫: '原来是酱紫。',
  卧槽: '卧槽，下雪了。',
  牛逼: '这个方案太牛逼了。',
  绝了: '这家的面绝了。',
  很: '今天天气很好看。',
  挺: '这件衣服挺好看。',
  超级: '这家店超级好吃。',
};

/** Places where a word looks like a match but should stay put. */
const LEFT_ALONE: Array<[string, string]> = [
  ['没问题。', '问题'],
  ['这算不成问题。', '问题'],
  ['这次的问题是我自己的。', '问题'],
  ['他讲方法论。', '方法'],
  ['真是没办法。', '办法'],
  ['我之所以迟到，是路上堵。', '所以'],
  ['下班以后去吃饭。', '以后'],
  ['这不可能。', '可能'],
  ['他很可能来。', '可能'],
  ['好好的一个周末。', '好好'],
  ['特别是你。', '特别'],
  ['特别的礼物。', '特别'],
  ['我不知道。', '知道'],
  ['谁知道呢。', '知道'],
  ['深度学习很火。', '学习'],
  ['底层能力很强。', '能力'],
  ['底层原因不明。', '原因'],
  ['想深入了解。', '了解'],
  ['成绩切实提升了。', '提升'],
  ['流程迭代优化了。', '优化'],
  ['要深度分析。', '分析'],
  ['这药不起作用。', '起作用'],
  ['这是没有用的东西。', '有用的'],
  ['我要看到底。', '看到'],
  ['周末聊聊天。', '聊聊'],
  ['请联系有关部门。', '有关'],
  ['需要进一步加强。', '加强'],
  ['需要积极参与。', '参与'],
  ['他深入研究过。', '研究'],
];

/** Swaps that only some styles use, and the style to turn them on. */
const STYLE_ONLY: Array<[string, string]> = [
  ['这事我来搞定。', 'blunt'],
  ['那是一段回忆。', 'poetic'],
  ['我明白你的意思。', 'comfort'],
];

const TABLES: Array<[string, readonly SwapEntry[]]> = [
  ['vocab', VOCAB],
  ['emotion', EMOTION],
  ['slang', SLANG],
  ['degree', DEGREE],
];

function optionsOf(entry: SwapEntry): string[] {
  return (typeof entry.to === 'string' ? [entry.to] : [...entry.to]).map((o) =>
    o.replace(/，$/, ''),
  );
}

describe('swap tables', () => {
  it('has a test sentence for every entry', () => {
    const missing = TABLES.flatMap(([, t]) => t.map((e) => e.from)).filter((f) => !(f in CASES));
    expect(missing).toEqual([]);
  });

  for (const [name, table] of TABLES) {
    for (const entry of table) {
      it(`${name}: swaps ${entry.from}`, () => {
        const input = CASES[entry.from] ?? '';
        const rule = swapRule('test', [entry]);
        const { output, samples } = runRule(ZH, rule, input, {
          styles: entry.styles ? [entry.styles[0] ?? ''] : [],
        });
        expect(samples.length, output).toBe(1);
        expect(
          optionsOf(entry).some((o) => output.includes(o)),
          output,
        ).toBe(true);
      });
    }
  }

  for (const [input, word] of LEFT_ALONE) {
    it(`leaves ${word} alone in ${input}`, () => {
      const { output, samples } = runRule(ZH, vocab, input, { styles: ['report'] });
      expect(output).toContain(word);
      expect(samples.some((s) => s.startsWith(`${word}→`))).toBe(false);
    });
  }

  it('a degree word in front goes with the feeling it qualifies', () => {
    expect(runRule(ZH, emotion, '今天很开心。').output).toBe('今天感到愉悦。');
    expect(runRule(ZH, emotion, '他走了，我非常难过。').output).toBe('他走了，我情绪低落。');
  });

  it('leaves feelings that are part of another word', () => {
    expect(runRule(ZH, emotion, '我爱吃开心果。').output).toBe('我爱吃开心果。');
    expect(runRule(ZH, emotion, '院子里生气勃勃。').output).toBe('院子里生气勃勃。');
    expect(runRule(ZH, emotion, '笑哭了。').output).toBe('笑哭了。');
  });

  it('leaves degree words that are not degree words', () => {
    for (const s of [
      '他跑得很快。',
      '很多人来了。',
      '他挺身而出。',
      '去超级市场。',
      '很重要。',
      '大家应该挺尴尬的。',
    ]) {
      expect(runRule(ZH, degree, s).output).toBe(s);
    }
  });

  it('only swaps slang it is sure about', () => {
    expect(runRule(ZH, slang, '你在干啥。').output).toBe('你在干什么。');
    expect(runRule(ZH, slang, '今天天气不错。').output).toBe('今天天气不错。');
  });

  for (const [input, style] of STYLE_ONLY) {
    it(`keeps ${input} for the ${style} style only`, () => {
      const other = style === 'report' ? 'comfort' : 'sycophant';
      expect(runRule(ZH, vocab, input, { styles: [other] }).output).toBe(input);
      expect(runRule(ZH, vocab, input, { styles: [style] }).output).not.toBe(input);
    });
  }

  it('comfort catches only what I understand, not what someone else does', () => {
    expect(runRule(ZH, vocab, '他明白了。', { styles: ['comfort'] }).output).toBe('他明白了。');
  });

  it('prefers the longer word when two overlap', () => {
    expect(runRule(ZH, vocab, '外面有点儿冷。').output).toBe('外面在一定程度上冷。');
    expect(runRule(ZH, vocab, '这件事对我影响很大。').output).toBe('这件事对我产生了深远的影响。');
  });

  it('never re-replaces its own output', () => {
    const once = runRule(ZH, vocab, '我们要提升能力，学习方法。').output;
    expect(runRule(ZH, vocab, once).output).not.toMatch(/切实切实|底层底层|深度深度/);
  });

  it('drops the trailing comma when punctuation already follows', () => {
    expect(replacementFor('在我看来，', '，你说呢')).toBe('在我看来');
    expect(replacementFor('在我看来，', '这样')).toBe('在我看来，');
  });

  it('swaps about 40%, 70% and all of the matches by dose', () => {
    const text = '我觉得很多问题都很重要。'.repeat(40);
    const share = (dose: 'light' | 'medium' | 'full') => {
      let hits = 0;
      for (let seed = 0; seed < 10; seed++)
        hits += runRule(ZH, vocab, text, { dose, seed }).samples.length;
      return hits / (10 * 40 * 4);
    };
    expect(share('light')).toBeGreaterThan(0.3);
    expect(share('light')).toBeLessThan(0.65);
    expect(share('medium')).toBeGreaterThan(0.6);
    expect(share('medium')).toBeLessThan(0.9);
    expect(share('full')).toBe(1);
    expect(SWAP_RATE.full).toEqual([1, 1]);
  });

  it('does not touch quoted words', () => {
    expect(runRule(ZH, vocab, '他说“我觉得很重要”。').output).toBe('他说“我觉得很重要”。');
  });
});
