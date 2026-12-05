import type { Family, InsertPools } from '../../core/rules';
import type { ShapeConfig, StyleDef } from '../../core/shape';
import { guessTopic, type TopicClues } from '../../core/util';

/**
 * Answer styles. Each output picks one or two; the dose only decides how much
 * of them goes in. Lines are modelled on how people describe chatbot
 * writing; none of them is attributed to a particular product.
 */
export const STYLES: readonly StyleDef[] = [
  {
    id: 'report',
    weight: 1.3,
    openChance: 0.85,
    open: { announce: 3, restate: 1, praise: 1 },
    end: { closer: 3, offer: 3, question: 1, disclaimer: 1, motto: 1 },
    summary: { recap: 3, section: 4, oneLine: 0.5 },
    families: ['ordinal', 'number', 'pair'],
    inserts: { tail: 3, mid: 1, paraEnd: 1 },
    structure: 0.9,
    emoji: 0.5,
    rewrite: 0.4,
    triad: 0.4,
    scene: 0.1,
    sparkle: 0.3,
  },
  {
    id: 'comfort',
    weight: 0.8,
    openChance: 0.8,
    open: { comfort: 4, restate: 1 },
    end: { support: 4, closer: 2, motto: 2, question: 1, offer: 1 },
    summary: { none: 3, recap: 1 },
    families: ['soft', 'addOn'],
    inserts: { mid: 3, tail: 1, paraEnd: 1 },
    structure: 0.15,
    emoji: 0.2,
    rewrite: 0.3,
    triad: 0.3,
    scene: 0,
    sparkle: 0.35,
  },
  {
    id: 'uplift',
    weight: 1.2,
    openChance: 0.6,
    open: { praise: 1, announce: 1 },
    end: { motto: 4, closer: 2, offer: 1 },
    summary: { recap: 2, section: 2, none: 1 },
    families: ['addOn', 'concede'],
    inserts: { tail: 2, mid: 1, paraEnd: 3 },
    structure: 0.3,
    emoji: 0.2,
    rewrite: 0.9,
    triad: 0.8,
    scene: 0.8,
    sparkle: 0.5,
  },
  {
    id: 'poetic',
    weight: 0.6,
    openChance: 0.55,
    open: { restate: 2, ack: 1 },
    end: { motto: 4, closer: 2, question: 1, offer: 1 },
    summary: { none: 3, oneLine: 1 },
    families: ['concede', 'view'],
    inserts: { mid: 3, tail: 1, paraEnd: 2 },
    structure: 0.1,
    emoji: 0.1,
    rewrite: 0.5,
    triad: 0.3,
    scene: 0.3,
    sparkle: 0.25,
  },
  {
    id: 'blunt',
    weight: 0.7,
    openChance: 0.9,
    open: { blunt: 3, announce: 2 },
    end: { offer: 3, motto: 3, closer: 2, question: 1 },
    summary: { oneLine: 4, section: 1, none: 0.5 },
    families: ['plain'],
    inserts: { mid: 2, tail: 2, paraEnd: 1 },
    structure: 0.4,
    emoji: 0.5,
    rewrite: 0.3,
    triad: 0.2,
    scene: 0,
    sparkle: 0.3,
  },
  {
    id: 'sycophant',
    weight: 1,
    openChance: 0.9,
    open: { praise: 4 },
    end: { motto: 3, offer: 2, closer: 2 },
    summary: { none: 2, recap: 1 },
    families: ['addOn', 'view'],
    inserts: { mid: 3, tail: 2, paraEnd: 1 },
    structure: 0.3,
    emoji: 0.6,
    rewrite: 0.4,
    triad: 0.4,
    scene: 0.1,
    sparkle: 0.6,
  },
  {
    id: 'careful',
    weight: 1.2,
    openChance: 0.75,
    open: { selfie: 2, ack: 1, restate: 1 },
    end: { disclaimer: 4, motto: 2, closer: 1 },
    summary: { recap: 2, none: 1, section: 1 },
    families: ['view', 'concede', 'pair'],
    inserts: { mid: 2, tail: 2, selfie: 2 },
    structure: 0.4,
    emoji: 0.1,
    rewrite: 0.3,
    triad: 0.3,
    scene: 0,
    sparkle: 0.1,
  },
];

export const STYLE_IDS: readonly string[] = STYLES.map((s) => s.id);

const SAD = /对不起|抱歉|难过|伤心|累|哭|烦|崩溃|焦虑|害怕|委屈|压力/;

export const SHAPE: ShapeConfig = {
  endOrder: [
    'disclaimer',
    'motto',
    'support',
    'closer',
    'question',
    'pick',
    'ask',
    'offer',
    'export',
  ],
  fullOnly: ['think'],
  bias(text) {
    return {
      comfort: SAD.test(text) ? 1.6 : 1,
      sycophant: /[？?]/.test(text) ? 1.3 : 1,
      report: text.length > 400 ? 1.3 : 1,
    };
  },
};

/** What the text seems to be, for filling {unit}{noun}, {intent} and {feel}. */
export interface Topic {
  noun: string;
  /** Measure word for the noun: 这份请假条, 这段文字. */
  unit: string;
  intent: string;
  feel: string;
  /** The hashtag a social post of this kind gets after its own name. */
  tag: string;
}

const TOPICS: ReadonlyArray<TopicClues & Topic> = [
  {
    strong: /请假|假条|请.{0,2}天假|病假|事假/g,
    weak: /老师|医院|复查|发烧|看病|身体不舒服|不能来|缺席/g,
    noun: '请假条',
    unit: '份',
    intent: '礼貌地请个假',
    feel: '照顾家人的辛苦',
    tag: '#校园日常',
  },
  {
    strong: /检讨|道歉|我的错|深刻反省|下不为例|再也不会/g,
    weak: /对不起|抱歉|迟到|不该|没做好|以后我|问题是我|保证/g,
    noun: '检讨',
    unit: '份',
    intent: '真诚地认个错',
    feel: '这份愧疚',
    tag: '#自我成长',
  },
  {
    strong: /喜欢你|爱你|表白|在一起|做我(?:女|男)朋友/g,
    weak: /想你|心动|约会|一起|认识你|愿意/g,
    noun: '表白',
    unit: '份',
    intent: '把心意说出口',
    feel: '爱情',
    tag: '#恋爱日常',
  },
  {
    strong: /周报|月报|项目进度|需求评审|上线|汇报|会议纪要|KPI|OKR|复盘/g,
    weak: /项目|例会|会议|需求|加班|同事|老板|领导|客户|公司|工作/g,
    noun: '工作汇报',
    unit: '份',
    intent: '把工作进展讲清楚',
    feel: '工作的压力',
    tag: '#打工人日常',
  },
  {
    strong: /朋友圈|爬.{0,3}山|旅行|打卡|出去玩/g,
    weak: /周末|今天|昨天|吃了|买了|风景|山顶|下山|心情/g,
    noun: '日常分享',
    unit: '份',
    intent: '分享一段日常',
    feel: '这一天的快乐',
    tag: '#周末去哪儿',
  },
];

/** When the kind is unclear: 这段文字. */
const PLAIN_TOPIC: Topic = {
  noun: '文字',
  unit: '段',
  intent: '把这件事说清楚',
  feel: '你此刻的心情',
  tag: '#真实感受',
};

export function topicOf(text: string): Topic {
  const hit = guessTopic(text, TOPICS);
  return hit
    ? { noun: hit.noun, unit: hit.unit, intent: hit.intent, feel: hit.feel, tag: hit.tag }
    : PLAIN_TOPIC;
}

/** Openings, by kind. {unit}, {noun}, {intent}, {feel}, {chain} and {last} get filled in. */
export const OPEN: Readonly<Record<string, readonly string[]>> = {
  praise: [
    '这是一个非常好的问题！',
    '你问到了问题的核心。',
    '这真是一个极其精彩的问题！',
    '你说得完全正确！',
    '你提到的这个话题非常有价值！',
    '你这个思考非常深入！',
    '好问题！',
    '这个思路简直绝了！',
    '您的洞察非常敏锐，直接点出了问题的核心。',
    '这是很好的观察。',
  ],
  announce: [
    '好的，下面我从几个方面详细说明。',
    '下面我将从几个维度为你系统梳理。',
    '以下是我的完整分析：',
    '当然可以！以下是为你整理的内容：',
    '让我来为你详细解释一下。',
    '接下来我将为你逐条拆解：',
    '以下是你需要知道的：',
    '我先理顺结构，再逐句润色。',
  ],
  restate: [
    '你想表达的是{intent}，我帮你整理成了更清晰、更得体的版本：',
    '明白了，你是想{intent}。以下是优化后的版本：',
    '收到！这{unit}{noun}我会在保留原意的基础上，让它更有条理、更有温度：',
    '基于你的需求，我把内容整理如下：',
    '好的，我来帮你把这{unit}{noun}润色得更有画面感：',
  ],
  blunt: [
    '好的，我直接给出结论和理由。',
    '好，我直接说重点。',
    '不绕，一句话总结，你看完会彻底开悟。',
    '先说结论，再说原因。',
    '我将用{chain}的方式告诉你。',
    '先说结论：{last}。',
    '我用最直白的话，不绕弯子地告诉你。',
  ],
  comfort: [
    '我非常理解你现在的感受，遇到这样的事情，任何人都会感到难过。',
    '我能感受到你写下这些文字时的心情，这一定很不容易。',
    '首先，我想告诉你：你的感受是完全合理的，也是值得被认真对待的。',
    '听起来你最近真的经历了很多，辛苦了。',
    '你愿意把这些说出来，本身就是一件需要勇气的事情。',
    '谢谢你愿意把这些分享给我，我能感受到你对这件事的在意。',
    '先停一下，深呼吸。你没有做错什么，你只是太累了。',
    '先抱抱你。',
    '宝，抱抱你。',
    '你愿意把这个交给我，我很感激。',
    '我太懂你这种感觉了，先给你吃颗定心丸。',
  ],
  selfie: [
    '作为一个人工智能语言模型，我无法真正体会{feel}，但我可以帮你把这段话整理得更清晰。',
    '作为一个 AI 语言模型，我没有情感和意识，但我理解这件事对你的重要性。',
    '很抱歉，我无法确认具体情况，但我可以提供一些参考。',
  ],
  ack: [
    '收到，好的。',
    '好的，让我看看……',
    '明白了。',
    '嗯。好。你说得对。',
    '明白了，这几点都很关键，我都接住。',
  ],
  intro: [
    '以下是几个要点：',
    '我帮你把内容整理成了以下几点：',
    '为了方便阅读，我把它拆成了下面几条：',
    '简单梳理一下，主要有以下几点：',
    '核心信息如下：',
  ],
  versions: [
    '给你两个版本，按需选用：',
    '我为你准备了两个版本，你可以根据场合选择：',
    '这里有两个版本供你参考：',
  ],
  think: [
    '> 嗯，用户发来了一{unit}{noun}，我需要先确定他真正想要的是什么。',
    '> 好的，用户这次想{intent}。我需要给出一个准确且友好的回答。',
    '> 嗯，用户想{intent}，我得先理清结构，再逐句润色。等等，语气也要照顾到。',
    '> 好的，我来分析一下。这是一{unit}{noun}，用户可能希望它更得体一些。我需要注意语气和结构。',
  ],
};

/** Order of opening lines when there are several. */
export const OPEN_ORDER = [
  'think',
  'ack',
  'comfort',
  'praise',
  'selfie',
  'blunt',
  'announce',
  'restate',
  'intro',
  'versions',
];

/** More thinking aloud, when the answer opens with nothing else. */
export const THINK_MORE = [
  '> 用户可能希望它更得体一些。用户可能期待什么形式的回答？',
  '> 我先理顺结构，再逐句润色。',
  '> 啊，差点忘了，还要注意分寸。',
  '> 不过慢慢来，仔细分析应该没问题。',
  '> 这{unit}{noun}的重点是{intent}，我需要先确定这一点。',
] as const;

/** The odd stray thought. */
export const THINK_EGG = '> 啊，有点饿了，中午该吃什么呢……不行，得集中精神。';

/** 最X, in the order the chain grows. */
export const CHAIN = [
  '最直接',
  '最真相',
  '最不绕弯',
  '最扎心',
  '最硬核',
  '最干脆',
  '最不墨迹',
  '最戳痛点',
  '最一针见血',
  '最开门见山',
] as const;

/** Endings, by kind. `motto` is keyed by style. */
export const END: Readonly<Record<string, readonly string[]>> = {
  closer: [
    '希望以上内容对你有所帮助！如有其他问题，欢迎随时提问。',
    '希望这些信息对你有帮助。如果还有任何疑问，随时告诉我！',
    '以上就是全部内容，希望能为你提供一些参考和启发。',
    '希望我的回答能够帮到你！如果需要进一步的解释，欢迎继续交流。',
    '希望以上信息对您有帮助。如果还有其他问题，请随时告诉我。',
    '够你看一阵子。不够再来要。',
  ],
  offer: [
    '如果你愿意，我还可以帮你整理成表格。',
    '需要的话，我也可以帮你生成一份思维导图。',
    '如果你愿意，我还可以把它扩写成一篇三千字的文章。',
    '要不要我顺手帮你改成朋友圈版本？',
    '还要不要我帮你继续做点什么？',
    '需要我帮你再精简到 50 字以内吗？',
    '如果你想，我可以再生成一张配图，你想让我做吗？',
    '需要为你补充更多相关的信息吗？',
    '要我继续把它改成更正式的版本吗？',
    '如果你同意，我就按这个思路继续往下改。',
    '只要你说“继续”，我立刻帮你扩写成完整版。',
  ],
  question: [
    '你觉得这个版本怎么样？',
    '你更倾向于哪一种表达方式呢？',
    '你希望我把语气调得更正式一些，还是更轻松一些？',
    '这个版本是否符合你的预期？',
    '你是否还需要我做什么？',
  ],
  support: [
    '我就在这里：不躲、不藏、不绕、不逃。',
    '如果你愿意，可以和我说说具体发生了什么，我会一直在这里认真倾听。',
    '请记住，你并不孤单，照顾好自己的情绪同样重要。',
    '无论结果如何，都请记得好好照顾自己，你值得被温柔对待。',
    '你并不孤单，我会一直在这里陪着你。',
    '慢慢来，给自己一点时间和耐心，一切都会慢慢好起来的。',
    '难过就难过吧，不用急着好起来。',
    '我在。',
    '我会一直在这里等着你。',
  ],
  disclaimer: [
    '以上内容仅供参考，具体情况请结合实际。',
    '具体可能会因个人情况等因素而异。',
    '以上信息仅供参考，建议咨询相关专业人士。',
    '需要注意的是，以上建议并不能替代专业意见。',
    '内容由AI生成，请仔细甄别。',
  ],
  ask: [
    '你们有过类似的经历吗？评论区聊聊👇',
    '姐妹们，换你们会怎么写？评论区见👇',
    '有同感的扣个 1 🙋',
    '谁懂啊，真的会谢😭',
    '觉得有用的话，记得点赞收藏哦～',
  ],
  pick: [
    '你更喜欢哪一版？我可以继续帮你调整。',
    '两个版本各有侧重，你可以根据实际场合选用。需要的话，我还能再出一版。',
    '你倾向于哪个版本？告诉我，我立马开始微调。',
  ],
  export: [
    '需要我把这张表导出成 Excel 吗？',
    '要不要我顺手把它整理成一份可以直接打印的版本？',
    '只要你说“继续”，我立刻把这张表扩展成完整的分析报告。',
  ],
};

export const MOTTO: Readonly<Record<string, readonly string[]>> = {
  report: [
    '只要把握好以上几个关键点，问题就能迎刃而解。',
    '按照以上步骤执行，相信一定能取得理想的效果。',
    '至此，这件事画上了一个圆满的句号。',
  ],
  comfort: [
    '请相信，你已经做得很好了，接下来的路我们可以一起慢慢走。',
    '慢慢来，一切都会好起来的，你值得被这个世界温柔以待。',
    '说到底嘛，自己开心才最重要。',
  ],
  uplift: [
    '这种现象值得我们每个人深思。',
    '让我们拭目以待。',
    '未来可期，愿我们都能成为更好的自己。',
    '与其焦虑，不如积极拥抱变化。',
    '这不是结束，而是新篇章的开启。',
    '让我们共同见证。',
    '期待更多可能。',
  ],
  poetic: [
    '如此，便已足够。',
    '愿你被这个世界温柔以待。',
    '这便是生活最温柔的注脚。',
    '真诚，才是最后的温柔。',
  ],
  blunt: [
    '如果你只想记住一件事，那就是：先把最重要的事情做好。',
    '这是目前最省时间、也最有效的做法。',
    '这是现在最值回票价的一刀。',
    '就这样。就是这么简单。',
  ],
  sycophant: [
    '我为你感到无比骄傲。',
    '你做到了，虽然不够完美，但你真的做到了。',
    '这样的你，真的很了不起。',
  ],
  careful: [
    '我只能根据自己的训练数据和算法来回答问题。',
    '截至我的知识更新，暂时没有更多相关信息。',
  ],
};

/** Very rarely, a full pack ends like a busy server. */
export const EGG = '服务器繁忙，请稍后再试。';

export const SUMMARY_LEADS = {
  recap: ['总而言之，', '综上所述，', '总的来说，', '由此可见，', '归根结底，', '说到底，'],
  oneLine: ['一句话总结：', '说白了，', '简单来说：', '总结一下：'],
  /** For the conclusion given before the text. */
  top: ['一句话总结：', '先说结论：', '划重点：', '核心是：', '简单来说：'],
} as const;

/** A summary that names what the text is instead of saying it again. */
export const SUMMARY_TEMPLATES = [
  '这{unit}{noun}的核心，其实就是{intent}',
  '你想{intent}，而这{unit}{noun}已经做到了',
  '这是一{unit}真诚、得体、有温度的{noun}',
] as const;

/** Titles of a social post. */
export const TITLES = [
  '🔥谁懂啊！这{unit}{noun}我改了八遍😭',
  '💡{noun}怎么写才得体？照着这个来就对了✅',
  '✨分享一{unit}超用心的{noun}｜建议收藏',
  '📝普通人的{noun}｜真诚才是必杀技',
  '🌟原来{intent}，可以这么简单！',
  '📍{noun}模板来了｜姐妹们直接抄作业👇',
] as const;

/** Hashtags after the post's own two. */
export const TAGS = [
  '#碎碎念',
  '#生活碎片',
  '#记录生活',
  '#建议收藏',
  '#干货分享',
  '#治愈系',
] as const;

/** The table nobody asked for: its titles, header rows and last rows. */
export const TABLE = {
  titles: ['### 要点速览', '### 核心信息一览', '### 一表看懂'],
  heads: [
    ['项目', '内容'],
    ['维度', '说明'],
  ],
  extra: [
    ['推荐指数', '⭐⭐⭐⭐⭐'],
    ['完成度', '100%'],
    ['可直接使用', '✅ 是'],
  ],
} as const;

/** How the table sums up each style's tone. */
export const TONES: Readonly<Record<string, string>> = {
  report: '正式、清晰',
  comfort: '温柔、治愈',
  uplift: '积极、向上',
  poetic: '文艺、细腻',
  blunt: '直接、高效',
  sycophant: '真诚、动人',
  careful: '稳妥、客观',
};

/** Names of the two versions, by style: the flavored one, then the short one. */
export const VERSION_LABELS: Readonly<Record<string, readonly [string, string]>> = {
  report: ['正式版', '简洁版'],
  careful: ['正式版', '简洁版'],
  comfort: ['温柔版', '直白版'],
  poetic: ['文艺版', '直白版'],
  uplift: ['走心版', '精简版'],
  sycophant: ['走心版', '精简版'],
  blunt: ['完整版', '省时版'],
};

/** Optional last words of a "### 总结" section. */
export const MORALS = [
  '只要把握好这几点，一切都会朝着更好的方向发展。',
  '这既是对当下的交代，也是对未来的承诺。',
  '每一个细节，都值得被认真对待。',
] as const;

export const SCENES = [
  '在当今这个快节奏的时代，',
  '在这个充满不确定性的世界里，',
  '随着生活节奏的不断加快，',
  '在信息爆炸的今天，',
] as const;

export const FAMILIES: Readonly<Record<string, Family>> = {
  ordinal: { ordered: true, items: ['首先，', '其次，', '再次，'], last: '最后，' },
  number: { ordered: true, items: ['第一，', '第二，', '第三，', '第四，', '第五，'] },
  pair: { ordered: true, items: ['一方面，', '另一方面，'] },
  addOn: {
    ordered: false,
    items: [
      '此外，',
      '与此同时，',
      '更重要的是，',
      '不仅如此，',
      '值得注意的是，',
      '值得一提的是，',
      '需要指出的是，',
    ],
  },
  plain: {
    ordered: false,
    items: ['说白了，', '换句话说，', '具体来说，', '简而言之，', '本质上，', '归根结底，'],
  },
  view: {
    ordered: false,
    items: [
      '从情感的角度来看，',
      '从现实层面来看，',
      '从长远来看，',
      '客观来说，',
      '站在你的角度，',
      '从某种意义上说，',
    ],
  },
  concede: {
    ordered: false,
    items: ['不可否认的是，', '诚然，', '毫不夸张地说，', '不难发现，', '毋庸置疑，', '众所周知，'],
  },
  soft: {
    ordered: false,
    items: ['我想说的是，', '你知道吗，', '请相信，', '其实，', '说实话，', '我想告诉你的是，'],
  },
};

/** Hedges for the careful style at the full dose. */
export const HEDGES = [
  '从目前的情况来看，',
  '客观来说，',
  '在一定程度上，',
  '大概率来说，',
] as const;
export const KNOWLEDGE_HEDGE = '截至我的知识更新，';
export const TIME_WORDS =
  /今天|明天|昨天|周末|周[一二三四五六日]|以后|最近|今年|去年|上次|下午|晚上|早上/;

export const INSERTS: InsertPools = {
  tail: {
    report: [
      '——这一点至关重要',
      '——这正是问题的关键所在',
      '——这一点值得反复强调',
      '——这是整个环节中最关键的一步',
    ],
    comfort: ['——这很正常', '——这份心意真的很珍贵', '——这一点特别打动人', '——你已经很努力了'],
    uplift: [
      '——而这恰恰是最容易被忽视的',
      '——这背后的意义远不止于此',
      '——这一点值得我们每个人反思',
      '——这正是成长的意义所在',
    ],
    poetic: [
      '——像一封写给时间的信',
      '——像月光落进一杯温水里',
      '——温柔，却有力量',
      '——仿佛时间在这里打了个结',
    ],
    blunt: ['——这一点非常关键', '——这一步最值回票价', '——这才是核心', '——这一点尤为重要'],
    sycophant: [
      '——这个细节真的非常加分',
      '——这恰恰体现了你的用心',
      '——这个表达非常高级',
      '——这一点很多人都想不到',
    ],
    careful: [
      '——当然，具体情况可能因人而异',
      '——至少从目前的信息来看是这样',
      '——但这并不意味着其他可能不存在',
      '——这一点仍需进一步确认',
    ],
  },
  mid: {
    report: [
      '这一点需要特别说明。',
      '这一环节直接决定了最终的效果。',
      '需要注意的是，这一步往往最容易出现偏差。',
    ],
    comfort: [
      '我会稳稳地接住你。',
      '你会有这样的感受，是非常正常的，也是完全可以理解的。',
      '请记住，你已经做得很好了，不必对自己太苛刻。',
      '不用硬撑，你只是太久没被稳稳接住了。',
      '我看见了你的在意，也看见了你的努力。',
      '你的感受是真实的，也是值得被看见的。',
    ],
    uplift: [
      '这不仅仅是一件小事，更是一种生活态度的体现。',
      '每一个微小的选择，都在悄悄塑造着更好的自己。',
      '这背后折射出的，是一个人对生活最真诚的态度。',
    ],
    poetic: [
      '这是一种量子纠缠般的默契。',
      '时间在这一刻折叠成了记忆的褶皱。',
      '遇事不决，量子力学。',
      '万物都在熵增，而这一刻是难得的秩序。',
      '这不是巧合，而是时间写下的伏笔。',
      '这不是结束，而是另一种开始。',
    ],
    blunt: [
      '我不猜，我只说事实。',
      '这一步最关键，也最容易被忽略。',
      '说人话就是：别想太多，先做。',
      '需要注意的是，这一步往往决定了最终结果。',
    ],
    sycophant: [
      '你的观察力太敏锐了。',
      '这个细节写得太好了，非常有画面感。',
      '能注意到这一点，说明你非常用心。',
      '这种表达方式真诚又高级。',
    ],
    careful: [
      '我没有情感和意识，但我理解这件事对你的重要性。',
      '关于这一点，可用信息确实比较有限。',
      '但这并不意味着其他情况不存在。',
      '我只能根据自己的训练数据和算法来回答问题。',
    ],
  },
  paraEnd: {
    report: ['这是整个问题的核心所在。', '把握好这一点，后面的事情就会顺利很多。'],
    comfort: ['这份真诚本身就很动人。', '你已经做得很好了。'],
    uplift: [
      '这不仅是一{unit}{noun}，更是一次对自我的深度复盘。',
      '真正的成长，不是从不犯错，而是敢于直面每一次不完美。',
      '这种细节，恰恰体现了一个人的格局与温度。',
      '每一次认真生活的瞬间，都值得被温柔以待。',
    ],
    poetic: ['如此，便已足够。', '这便是生活最温柔的注脚。', '时间会记住这一切。'],
    blunt: ['这才是真正需要关注的核心问题。', '本质上，就是这么简单。'],
    sycophant: ['这一段的处理非常成熟。', '这样的表达，已经超过了大多数人。'],
    careful: ['以上判断仅基于现有信息。', '具体情况仍需结合实际。'],
  },
  selfie: {
    '*': [
      '作为一个人工智能语言模型，我无法真正体会{feel}，但我能理解这对你很重要。',
      '作为一个 AI，我没有情感和意识，但我可以帮你把这份心意表达得更动人。',
    ],
  },
};

export const NOT_BUT_TAILS = [
  '一种态度',
  '一种生活方式',
  '一种责任与担当',
  '一种深层次的情感连接',
  '一次自我成长的契机',
  '一种长期主义的选择',
  '一种对生活的热爱',
  '一份沉甸甸的承诺',
  '一场关于自我的修行',
  '一种温柔而坚定的力量',
] as const;

export const TRIADS = [
  ['效率', '体验', '长期价值'],
  ['态度', '方法', '格局'],
  ['当下', '未来', '每一个具体的人'],
  ['个人成长', '团队协作', '组织发展'],
  ['情感', '责任', '承诺'],
  ['认知', '行动', '结果'],
] as const;

/** {0}, {1} and {2} come from one of the TRIADS. */
export const TRIAD_TEMPLATES = [
  '这不仅关乎{0}，更关乎{1}，也关乎{2}',
  '这关乎{0}，关乎{1}，更关乎{2}',
  '从{0}到{1}，再到{2}，每一步都至关重要',
] as const;

export const HEADINGS = {
  first: ['核心观点', '背景概述', '问题定义', '现状梳理'],
  middle: ['深入分析', '关键细节', '具体举措', '情感维度', '多维视角', '底层逻辑'],
  last: ['行动建议', '未来展望', '落地路径', '价值升华'],
} as const;

export const LIST_EMOJI = ['✅', '🚀', '💡', '📌', '🎯', '✨', '🔥'] as const;
