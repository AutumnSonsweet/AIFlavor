import type { Strings } from './types';

const FONT =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", "Noto Sans SC", -apple-system, "Segoe UI", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

export const ZH_STRINGS: Strings = {
  lang: 'zh',
  empty: '先写点什么，或者点一个示例。',
  jammed: '这段字把味精卡住了。换一段试试？',
  oops: '出了点小问题，刷新一下试试。',
  truncated: '太长了，只腌了前 5000 字。',
  wrongScript: '没认出中文。味精目前只对中文起作用，英文请用英文版。',
  tooSalty: '再加就齁了。',
  copied: '复制好了，去粘贴吧。',
  copyFailed: '复制没成功。文字已经选中，长按或右键手动复制吧。',
  shareFailed: '图片没生成出来，再试一次？',
  share: '生成对比图',
  sharing: '生成中…',
  shareTipTouch: '长按图片保存，或者直接转发给朋友。',
  original: (s) => `原文 ${s}%`,
  meterSr: (s, note) => `AI 浓度 ${s}%。${note}`,
  notes: {
    max: '保留 0.1% 人味，以示尊重。',
    t90: '检测器看了都得点头。',
    t70: '已经很像一份周报了。',
    t40: '开始有那个味儿了。',
    t20: '味道还淡，可以再加一勺。',
    low: '还是你自己的味道。',
  },
  raw: {
    tag: '原料',
    t70: '原料已经腌过了。这个数只看像不像，不看是谁写的。',
    t40: '原料本身就挺入味。这个数只看像不像，不看是谁写的。',
    t20: '原料带一点 AI 味。这个数只看像不像，不看是谁写的。',
    low: '原料很新鲜，几乎尝不出 AI 味。',
  },
  card: {
    brand: 'AI 味精',
    tagline: '本品含人工智能香精，不含人工智能。',
    before: '原文',
    after: '加味精后',
    label: 'AI 浓度',
    site: 'autumnsonsweet.github.io/AIFlavor',
    font: FONT,
    originalMax: 120,
    flavoredMax: 300,
    words: false,
  },
};
