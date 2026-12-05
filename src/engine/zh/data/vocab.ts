export interface SwapEntry {
  from: string;
  /** One replacement, or several to pick from by seed. */
  to: string | readonly string[];
  /** Tier 1 words are the unmistakable ones. Low doses reach for them a little more often. */
  tier?: 1 | 2;
  /** Return true to leave this occurrence alone. `before` and `after` hold two chars each. */
  skip?: (before: string, after: string) => boolean;
  /** Swallow a degree word in front: 很开心 → 感到愉悦, not 很感到愉悦. */
  absorb?: boolean;
  /** Only when one of these styles is in the plan. */
  styles?: readonly string[];
}

/** Degree words an `absorb` entry swallows, longest first. */
export const DEGREE_WORDS = ['特别', '非常', '十分', '很', '好', '太', '超', '真', '挺'] as const;

const afterSubjectOnly = (before: string): boolean =>
  !(before === '' || /[，,；;：:我你他她它们]$/.test(before));
const notAfter = (chars: string) => (before: string) =>
  before !== '' && chars.includes(before.slice(-1));
/** Followed by punctuation, the end, or 的/了/里/中: the word is used as a noun or adjective. */
const wordEnds = (_b: string, after: string): boolean =>
  !/^(?:$|[的了里中，,。！？!?、；;：:…—\s])/.test(after);

/**
 * Plain word → word chatbots reach for. Hand-picked so they rarely misfire;
 * every entry has a test. Some results read a bit forced ("诸多年"), which is
 * fine: that is how machine prose sounds. Longer entries win when two overlap.
 */
export const VOCAB: readonly SwapEntry[] = [
  { from: '非常重要', to: ['至关重要', '举足轻重'], tier: 1 },
  { from: '特别重要', to: '至关重要', tier: 1 },
  { from: '很重要', to: ['至关重要', '举足轻重'], tier: 1 },
  {
    from: '问题',
    to: ['痛点', '挑战'],
    tier: 1,
    // 没问题, and 问题是我的 (whose fault it is) would turn into nonsense.
    skip: (b, a) => /(?:没|不成)$/.test(b) || /^是[我你他她自]/.test(a),
  },
  { from: '方法', to: '抓手', tier: 1, skip: (_b, a) => a.startsWith('论') },
  { from: '办法', to: '抓手', tier: 2, skip: notAfter('没') },
  { from: '很多', to: '诸多', tier: 1 },
  { from: '许多', to: '诸多', tier: 2 },
  { from: '但是', to: '然而', tier: 1 },
  { from: '可是', to: '然而', tier: 2 },
  { from: '所以', to: '因此', tier: 1, skip: (b) => b.endsWith('之') },
  { from: '因为', to: '由于', tier: 2 },
  { from: '我觉得', to: '在我看来，', tier: 1 },
  { from: '我认为', to: '从我的角度来看，', tier: 2 },
  { from: '想法', to: '洞察', tier: 1 },
  { from: '发现', to: '洞察到', tier: 2 },
  { from: '思路', to: '底层逻辑', tier: 1 },
  { from: '经验', to: '方法论', tier: 1 },
  { from: '做法', to: '打法', tier: 1 },
  { from: '喜欢', to: '高度认可', tier: 1 },
  { from: '谢谢', to: '由衷感谢', tier: 2 },
  { from: '很抱歉', to: '深感抱歉', tier: 2 },
  { from: '对不起', to: '深表歉意', tier: 2 },
  { from: '以后', to: '在未来', tier: 2, skip: afterSubjectOnly },
  { from: '今后', to: '在未来', tier: 2 },
  { from: '总之', to: '综上所述，', tier: 1 },
  { from: '其实', to: ['事实上', '本质上'], tier: 2 },
  { from: '一起', to: '协同', tier: 2 },
  { from: '计划', to: '战略规划', tier: 2 },
  { from: '机会', to: '机遇', tier: 2 },
  { from: '变化', to: ['变革', '嬗变'], tier: 2 },
  { from: '变化很快', to: '日新月异', tier: 1 },
  { from: '发展很快', to: '日新月异', tier: 1 },
  { from: '改变', to: '重塑', tier: 2, skip: (_b, a) => /^(?:主意|心意)/.test(a) },
  { from: '结合', to: '深度融合', tier: 2 },
  { from: '全面', to: '全方位', tier: 2, skip: notAfter('不') },
  { from: '努力', to: '持续发力', tier: 2 },
  { from: '帮助', to: '赋能', tier: 1 },
  { from: '帮忙', to: '助力', tier: 2 },
  { from: '总结', to: '复盘', tier: 1 },
  { from: '反思', to: '深度复盘', tier: 1 },
  { from: '讨论', to: '对齐', tier: 1 },
  { from: '商量', to: '对齐', tier: 2 },
  { from: '沟通', to: '对齐颗粒度', tier: 2 },
  { from: '主要', to: '核心', tier: 2 },
  { from: '重点', to: '核心要点', tier: 2 },
  { from: '完成', to: '闭环', tier: 2 },
  { from: '解决', to: ['破局', '有效解决'], tier: 2 },
  { from: '学习', to: '深度学习', tier: 2, skip: (b) => b.endsWith('深度') },
  { from: '加油', to: '持续发力', tier: 2 },
  { from: '有点儿', to: '在一定程度上', tier: 2 },
  { from: '有点', to: '在一定程度上', tier: 2 },
  { from: '可能', to: '在某种程度上可能', tier: 2, skip: afterSubjectOnly },
  { from: '很有意思', to: '极具启发性', tier: 2 },
  { from: '不错', to: '可圈可点', tier: 2 },
  { from: '马上', to: '第一时间', tier: 2 },
  { from: '尽快', to: '第一时间', tier: 2 },
  { from: '好好', to: '系统性地', tier: 2, skip: (_b, a) => /^[的地儿]/.test(a) },
  { from: '简单来说', to: '简而言之', tier: 2 },
  { from: '一定要', to: '务必', tier: 2 },
  { from: '能力', to: '底层能力', tier: 2, skip: (b) => b.endsWith('底层') },
  { from: '错误', to: '偏差', tier: 2 },
  { from: '原因', to: ['底层原因', '根因'], tier: 2, skip: (b) => b.endsWith('底层') },
  { from: '提高', to: '显著提升', tier: 2 },
  { from: '提升', to: '切实提升', tier: 2, skip: (b) => /(?:切实|显著)$/.test(b) },
  { from: '改进', to: '迭代优化', tier: 2 },
  { from: '优化', to: '全面优化', tier: 2, skip: (b) => /(?:迭代|全面)$/.test(b) },
  { from: '特别', to: '尤为', tier: 2, skip: (_b, a) => /^[是的地]/.test(a) },
  { from: '联系', to: '链接', tier: 2 },
  { from: '知道', to: '深刻认识到', tier: 2, skip: (b) => /[不没谁]$/.test(b) },
  { from: '现在', to: '当下', tier: 2 },
  { from: '目前', to: '现阶段', tier: 2 },
  { from: '一些', to: '一系列', tier: 2 },
  { from: '感觉', to: '体感', tier: 2 },
  { from: '打算', to: '规划', tier: 2 },
  { from: '顺便', to: '同步', tier: 2 },
  { from: '检查', to: '排查', tier: 2 },
  { from: '心情', to: '情绪状态', tier: 2 },
  { from: '一直', to: '始终', tier: 2 },
  { from: '了解', to: '深入了解', tier: 2, skip: (b) => b.endsWith('深入') },
  { from: '积累', to: '沉淀', tier: 1 },
  { from: '整理', to: '梳理', tier: 2 },
  { from: '分析', to: ['拆解', '深度剖析'], tier: 1, skip: (b) => b.endsWith('深度') },
  { from: '详细', to: '保姆级', tier: 2 },
  { from: '注意事项', to: '避坑指南', tier: 1 },
  { from: '接受', to: '拥抱', tier: 2 },
  { from: '优势', to: '护城河', tier: 2 },
  { from: '省钱', to: '降本增效', tier: 1 },
  { from: '起作用', to: '发挥着关键作用', tier: 2, skip: notAfter('不没') },
  { from: '有用的', to: '宝贵的', tier: 2, skip: notAfter('没') },
  { from: '明显', to: '显著', tier: 2 },
  { from: '算是', to: '堪称', tier: 2 },
  { from: '多方面', to: '多维度', tier: 1 },
  { from: '关注', to: '聚焦', tier: 2 },
  { from: '看到', to: '见证', tier: 2, skip: (_b, a) => a.startsWith('底') },
  { from: '有好有坏', to: '是一把双刃剑', tier: 1 },
  { from: '实现', to: '落地', tier: 2 },
  { from: '加强', to: '进一步加强', tier: 2, skip: (b) => b.endsWith('一步') },
  { from: '完善', to: '进一步完善', tier: 2, skip: (b) => b.endsWith('一步') },
  { from: '参与', to: '积极参与', tier: 2, skip: (b) => b.endsWith('积极') },
  { from: '尝试', to: '积极探索', tier: 2 },
  { from: '保证', to: '切实保障', tier: 2 },
  { from: '流程', to: '全链路', tier: 2 },
  { from: '配合', to: '联动', tier: 2 },
  { from: '整体规划', to: '顶层设计', tier: 1 },
  { from: '聊聊', to: '深入探讨', tier: 1, skip: (_b, a) => a.startsWith('天') },
  { from: '研究', to: '深入研究', tier: 2, skip: (b) => b.endsWith('深入') },
  { from: '有关', to: '息息相关', tier: 2, skip: wordEnds },
  { from: '越来越好', to: '持续向好', tier: 2 },
  { from: '影响很大', to: '产生了深远的影响', tier: 1 },
  { from: '很大的影响', to: '深远的影响', tier: 1 },
  { from: '体现', to: '彰显', tier: 2 },
  { from: '包含', to: '蕴含', tier: 2 },
  { from: '补上', to: '补齐', tier: 2 },
  { from: '弄清楚', to: '厘清', tier: 2 },
  { from: '讲清楚', to: '掰开揉碎地讲清楚', tier: 2 },
  { from: '说说', to: '捋一捋', tier: 2 },
  // The blunt style talks like an engineer on a deadline.
  { from: '搞定', to: '稳稳兜住', tier: 1, styles: ['blunt', 'report'] },
  { from: '靠谱', to: '稳', tier: 2, styles: ['blunt', 'report'] },
  { from: '收尾', to: '收口', tier: 2, styles: ['blunt', 'report'] },
  { from: '落实', to: '压实', tier: 2, styles: ['blunt', 'report'] },
  { from: '说法', to: '口径', tier: 2, styles: ['blunt', 'report'] },
  { from: '这次', to: '这轮', tier: 2, styles: ['blunt'] },
  { from: '这一步', to: '这一刀', tier: 1, styles: ['blunt'] },
  { from: '找出来', to: '揪出来', tier: 2, styles: ['blunt'] },
  { from: '补充一下', to: '补一刀', tier: 1, styles: ['blunt'] },
  { from: '决定', to: '拍板', tier: 2, styles: ['blunt'], skip: (_b, a) => a.startsWith('性') },
  // The poetic style reaches for physics and folds of time.
  { from: '回忆', to: '记忆的褶皱', tier: 1, styles: ['poetic'], skip: wordEnds },
  { from: '缘分', to: '量子纠缠', tier: 1, styles: ['poetic'] },
  { from: '默契', to: '量子纠缠般的默契', tier: 1, styles: ['poetic'] },
  { from: '纠结', to: '处于量子叠加态', tier: 1, styles: ['poetic'], absorb: true },
  {
    from: '反复',
    to: '递归地',
    tier: 2,
    styles: ['poetic'],
    skip: (b, a) => b.endsWith('反') || a.startsWith('复'),
  },
  { from: '睡不着', to: '陷入了失眠的递归', tier: 1, styles: ['poetic'] },
  { from: '越来越乱', to: '不可逆地熵增', tier: 1, styles: ['poetic'] },
  { from: '背景', to: '底色', tier: 2, styles: ['poetic'] },
  { from: '天生的', to: '刻在基因里的', tier: 1, styles: ['poetic'] },
  // The comforting style catches whatever you throw at it.
  { from: '明白', to: '接住', tier: 1, styles: ['comfort'], skip: (b) => !b.endsWith('我') },
];

/** Feelings, turned into a report on feelings. */
export const EMOTION: readonly SwapEntry[] = [
  { from: '开心', to: '感到愉悦', absorb: true, skip: (_b, a) => a.startsWith('果') },
  { from: '高兴', to: '倍感欣慰', absorb: true },
  { from: '难过', to: '情绪低落', absorb: true },
  { from: '伤心', to: '情绪低落', absorb: true },
  { from: '生气', to: '感到不满', absorb: true, skip: (_b, a) => a.startsWith('勃') },
  { from: '气死我了', to: '产生了较为强烈的负面情绪' },
  { from: '气死了', to: '产生了较为强烈的负面情绪' },
  { from: '烦死了', to: '感到较为烦躁' },
  { from: '累死了', to: '身心处于高负荷状态' },
  { from: '好烦', to: '感到些许烦躁' },
  { from: '郁闷', to: '略感困扰', absorb: true },
  { from: '害怕', to: '感到些许不安', absorb: true },
  { from: '激动', to: '心情激荡', absorb: true },
  { from: '想哭', to: '泪腺受到了一定程度的刺激', absorb: true },
  { from: '哭了', to: '泪腺被触动了', skip: notAfter('笑') },
  { from: '笑死我了', to: '这令人忍俊不禁' },
  { from: '笑死', to: '令人忍俊不禁' },
  { from: '无语', to: '一时不知该如何回应', absorb: true },
];

/** Internet slang and dialect, in its Sunday best. */
export const SLANG: readonly SwapEntry[] = [
  { from: '咋办', to: '如何应对' },
  { from: '咋整', to: '如何处理' },
  { from: '咋了', to: '怎么了' },
  { from: '咋', to: '怎么' },
  { from: '啥', to: '什么' },
  { from: '木有', to: '没有' },
  { from: '神马', to: '什么' },
  { from: '灰常', to: '非常' },
  { from: '肿么', to: '怎么' },
  { from: '酱紫', to: '这样' },
  { from: '卧槽', to: '令人震惊的是' },
  { from: '牛逼', to: '表现卓越' },
  { from: '绝了', to: '堪称一绝' },
];

/** Degree words, a notch more formal. */
export const DEGREE: readonly SwapEntry[] = [
  {
    from: '很',
    to: ['十分', '极为'],
    skip: (b, a) =>
      b.endsWith('得') ||
      !/^\p{Script=Han}/u.test(a) ||
      /^(?:[多少久快早晚]|重要|开心|高兴|难过|伤心|生气|抱歉|有意思)/.test(a),
  },
  {
    from: '挺',
    to: '相当',
    // 挺好的 / 挺尴尬的 would read 相当尴尬的, which nobody writes.
    skip: (_b, a) =>
      !/^\p{Script=Han}/u.test(a) || /^[身住直起进]/.test(a) || /^\p{Script=Han}{1,4}的/u.test(a),
  },
  { from: '超级', to: '极其', skip: (_b, a) => a.startsWith('市') },
];

/**
 * Particles at the end of a sentence. Dropped, since models hardly use them.
 * The second string lists characters in front that make it part of a word (哎呀, 干嘛).
 */
export const PARTICLES = '啊呀嘛呗啦哦呢噢喔咯哟呦嘞哈';
export const PARTICLE_GUARD = '哎干毛啦嘻哈';
/** Laughter, which a model would never type. */
export const LAUGH_RE = /(?:[哈呵嘿嘻]){2,}/gu;

/** Characters that a run of three or more collapses to one, not two. */
export const COLLAPSE_TO_ONE = '好对是行嗯啊哦噢呜来走';

/** Every Han character a swap or deletion may make disappear. For tests. */
export const MAY_DROP = [
  ...new Set(
    [...VOCAB, ...EMOTION, ...SLANG, ...DEGREE]
      .flatMap((e) => Array.from(e.from))
      .concat(
        Array.from(PARTICLES),
        Array.from('哈呵嘿嘻'),
        [...DEGREE_WORDS].flatMap((w) => Array.from(w)),
      ),
  ),
].join('');
