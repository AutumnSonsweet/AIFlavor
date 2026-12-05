// The nutrition table's words. Only the table and the image need them, and both
// load after the first result, so this stays out of the first load.

import type { LabelText, Lang } from './types';

export const LABEL_TEXT: Readonly<Record<Lang, LabelText>> = {
  zh: {
    own: '原文含量',
    names: {
      canned: '预制句子',
      contrast: '「不是……而是」',
      dashes: '破折号',
      connectors: '「首先、其次、总之」',
      bold: '加粗',
      headings: '小标题和编号',
      bigWords: '「赋能」类大词',
      rhetoric: '「关键在于」类句式',
      emoji: '表情',
    },
    table: {
      title: '营养成分表',
      item: '项目',
      serving: '每份',
      per: '每 100 字',
      ai: 'AI 浓度',
      unit: '处',
    },
    per: 100,
  },
  en: {
    own: 'Your own words',
    names: {
      canned: 'pre-made sentences',
      contrast: '“not just X, but Y”',
      dashes: 'em dashes',
      connectors: '“furthermore” and friends',
      bold: 'bold',
      headings: 'headings and lists',
      bigWords: '“delve” words',
      emoji: 'emoji',
    },
    table: {
      title: 'Nutrition Facts',
      item: 'Amount',
      serving: 'Per serving',
      per: 'Per 100 words',
      ai: 'AI content',
      unit: '',
    },
    per: 100,
  },
};
