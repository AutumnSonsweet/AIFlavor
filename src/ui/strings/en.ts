import type { Strings } from './types';

const FONT =
  '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

export const EN_STRINGS: Strings = {
  lang: 'en',
  empty: 'Write something first, or pick a sample.',
  jammed: 'That one jammed the shaker. Try something else?',
  oops: 'Something went wrong. Try reloading.',
  truncated: 'That was long. Only the first 5,000 characters got seasoned.',
  wrongScript: "Couldn't find any English in there. This page only seasons English.",
  tooSalty: "Any more and it's all you'll taste.",
  copied: 'Copied. Go paste it somewhere.',
  copyFailed: "Couldn't copy. The text is selected, so copy it by hand.",
  shareFailed: "The image didn't come out. Try again?",
  share: 'Make an image',
  sharing: 'Drawing…',
  shareTipTouch: 'Press and hold to save it, or just send it to someone.',
  original: (s) => `Before ${s}%`,
  meterSr: (s, note) => `AI content ${s}%. ${note}`,
  notes: {
    max: 'We left 0.1% of you in there. Out of respect.',
    t90: 'Any detector would sign off on this.',
    t70: 'Reads like a quarterly update.',
    t40: "It's starting to taste like it.",
    t20: 'Still mild. Add another spoonful.',
    low: 'Still tastes like you.',
  },
  raw: {
    tag: 'As written',
    t70: 'Already marinated. This reads the style, not who wrote it.',
    t40: 'Already well seasoned. This reads the style, not who wrote it.',
    t20: 'A hint of AI flavor already. This reads the style, not who wrote it.',
    low: 'Fresh. Barely any AI flavor.',
  },
  card: {
    brand: 'AI Flavoring',
    tagline: 'Contains AI flavoring. Contains no AI.',
    before: 'Before',
    after: 'After',
    label: 'AI content',
    site: 'autumnsonsweet.github.io/AIFlavor/en',
    font: FONT,
    originalMax: 260,
    flavoredMax: 640,
    words: true,
  },
};
