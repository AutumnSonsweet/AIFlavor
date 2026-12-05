import { everywhere, type TellSpec } from '../core/label';
import {
  END,
  FAMILIES,
  INSERTS,
  MORALS,
  MOTTO,
  OPEN,
  TABLE,
  THINK_EGG,
  THINK_MORE,
  TITLES,
} from './data/styles';
import { countHan } from './segment';

/** Upper bound on purpose. The UI says we keep 0.1% of the human in there. */
export const MAX_SCORE = 99.9;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The longest stretch of a canned line without a template slot or a punctuation mark. */
function core(line: string): string {
  const parts = line.split(/\{[a-z]+\}|[，,。！？!?：:、…—>\s]+/u).filter((p) => countHan(p) >= 4);
  return parts.sort((a, b) => b.length - a.length)[0] ?? '';
}

const pool = (table: Readonly<Record<string, readonly string[]>>, keys: readonly string[]) =>
  keys.flatMap((k) => table[k] ?? []);

/**
 * Whole canned sentences in the classic assistant register: openings,
 * sign-offs, disclaimers and the stock lines. One match per line, so the count
 * is roughly "how many chatbot sentences are in here".
 */
const CLASSIC = [
  ...pool(OPEN, ['praise', 'announce', 'restate', 'selfie', 'think', 'intro', 'versions']),
  ...pool(END, ['closer', 'offer', 'disclaimer', 'pick', 'export']),
  ...THINK_MORE,
  THINK_EGG,
  ...TITLES,
  ...TABLE.titles,
  ...pool(MOTTO, ['report', 'uplift', 'sycophant', 'careful']),
  ...MORALS,
  ...['paraEnd', 'selfie'].flatMap((k) => Object.values(INSERTS[k] ?? {}).flat()),
  '### 总结',
  '这是一个非常好的问题',
  '希望以上内容对你有所帮助',
  '如有其他问题',
  '欢迎随时提问',
];

/** Canned lines in a softer, chattier register. Detectors notice them less. */
const SOFT = [
  ...pool(OPEN, ['comfort', 'blunt', 'ack']),
  ...pool(END, ['question', 'support', 'ask']),
  ...pool(MOTTO, ['comfort', 'poetic', 'blunt']),
  ...Object.values(INSERTS.mid ?? {}).flat(),
];

function linesRe(lines: readonly string[]): RegExp {
  const cores = lines.map((l) => (l.startsWith('###') ? l : core(l))).filter((c) => c.length >= 4);
  return new RegExp(
    [...new Set(cores)]
      .sort((a, b) => b.length - a.length)
      .map(escapeRe)
      .join('|'),
    'g',
  );
}
const BOILERPLATE_RE = linesRe(CLASSIC);
const SOFT_RE = linesRe(SOFT);

/** Connectors people almost never open a casual sentence with. One is a tell on its own. */
const STRONG_CONNECTOR_RE = new RegExp(
  `(?:${[
    ...['ordinal', 'number', 'pair', 'addOn', 'plain', 'view', 'concede'].flatMap((id) => {
      const f = FAMILIES[id];
      return f ? [...f.items, ...(f.last ? [f.last] : [])] : [];
    }),
    '总而言之，',
    '综上所述，',
  ]
    .map((s) => escapeRe(s.replace(/[，,]$/u, '')))
    .join('|')})[，,]`,
);

/** Words models over-use. Measured: they barely move a detector, slightly towards human. */
const LLM_RE =
  /毋庸置疑|息息相关|彰显|凸显|蕴含|多维度|系统性|切实|显著|进一步|深入探讨|不可或缺|举足轻重|至关重要|赋能|底层逻辑|闭环|抓手|颗粒度|全力以赴|持续发力|深刻认识到|在一定程度上|从某种意义上说|总体而言|值得一提的是/g;
const PARTICLE_RE = /[啊呀嘛呗啦哈哦呢噢喔咯哟呦嘞咧捏哇吧](?=[，。！？!?,~～…\s]|$)/gm;
const SLANG_RE =
  /哈哈|呵呵|嘿嘿|嘻嘻|卧槽|我靠|尼玛|我擦|艹|妈蛋|我去|天哪|天呐|咋|啥|木有|肿么|神马|酱紫|灰常|俺|咱|伤不起|碉堡|醉了|吐槽|逗比|傻逼|煞笔|二逼|贱人|晕死|倍儿|贼[好大多冷]|超[好爱棒甜大美开难累]|巨[好难多]|好[多久冷热累饿困]/g;
const CASUAL_PUNCT_RE = /[！!？?]{2,}|[。.]{2,}|[~～]|\.\.\.|…{3,}|\(|\)/g;
const RHETORIC_RE =
  /那么，|为什么会出现|原因主要有|答案其实|一方面|另一方面|核心原因在于|关键在于|归根结底|不仅[^。！？]{0,20}更|折射出/g;
const CONTRAST_RE =
  /不仅仅是[^。！？!?\n]{1,60}?更是|不是[^。！？!?\n]{1,40}?而是|不仅关乎[^。！？!?\n]{1,30}?更关乎/g;
const BOLD_RE = /\*\*[^*\n]+\*\*/g;
const NUMBERED_RE = /^\s*(?:\*\*)?\d+[.、．]/gm;
const HEADING_RE = /^#{1,6}\s/gm;
const DASH_RE = /——/g;
const FIRST_PERSON_RE = /我/g;
const HAN_RE = /\p{Script=Han}/gu;

/** What the ingredient list names, in the order it lists ties. */
export const TELLS: readonly TellSpec[] = [
  { id: 'canned', res: [BOILERPLATE_RE, SOFT_RE] },
  { id: 'contrast', res: [CONTRAST_RE] },
  { id: 'dashes', res: [DASH_RE] },
  { id: 'connectors', res: [everywhere(STRONG_CONNECTOR_RE)] },
  { id: 'bold', res: [BOLD_RE] },
  { id: 'headings', res: [HEADING_RE, NUMBERED_RE] },
  { id: 'bigWords', res: [LLM_RE] },
  { id: 'rhetoric', res: [RHETORIC_RE] },
  { id: 'emoji', res: [/\p{Extended_Pictographic}/gu] },
];

export interface Features {
  boilerplate: number;
  softLines: number;
  strongConnector: number;
  dashes: number;
  rhetoric: number;
  contrast: number;
  structure: number;
  llmWords: number;
  particles: number;
  slang: number;
  casualPunct: number;
  firstPerson: number;
  meanSentLen: number;
}

function count(text: string, re: RegExp): number {
  const m = text.match(re);
  return m ? m.length : 0;
}

/** Han characters per sentence, cutting at end marks, semicolons and line breaks. */
export function sentenceLengths(text: string): number[] {
  return text
    .split(/[。！？!?\n；;]+/)
    .map((s) => count(s, HAN_RE))
    .filter((n) => n > 0);
}

/**
 * Cheap signals a browser can count. "Per 100" counts are per 100 Han
 * characters, with short texts treated as 60 characters long. Canned lines
 * and dashes are counted that way too: one stock sentence in a long letter
 * moves the detector less than the same sentence in a short note.
 */
export function analyze(text: string): Features {
  const han = Math.max(countHan(text), 1);
  const per = 100 / Math.max(han, 60);
  const lengths = sentenceLengths(text);
  const mean = lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  return {
    boilerplate: Math.min(count(text, BOILERPLATE_RE), 8) * per,
    softLines: Math.min(count(text, SOFT_RE), 6) * per,
    strongConnector: STRONG_CONNECTOR_RE.test(text) ? 1 : 0,
    dashes: Math.min(count(text, DASH_RE), 6) * per,
    rhetoric: count(text, RHETORIC_RE) * per,
    contrast: Math.min(count(text, CONTRAST_RE), 4),
    structure: Math.min(
      count(text, BOLD_RE) + count(text, NUMBERED_RE) + count(text, HEADING_RE),
      8,
    ),
    llmWords: count(text, LLM_RE) * per,
    particles: count(text, PARTICLE_RE) * per,
    slang: count(text, SLANG_RE) * per,
    casualPunct: count(text, CASUAL_PUNCT_RE) * per,
    firstPerson: count(text, FIRST_PERSON_RE) * per,
    meanSentLen: Math.min(mean, 60) / 10,
  };
}

/**
 * Logistic model fitted to an open-source detector (AIGC_detector_zhv3) on
 * human-written texts from before 2022 and their flavored versions. The meter
 * says how much a flavoring moved the text, not whether any text is AI.
 */
export const WEIGHTS: Readonly<{ bias: number } & Features> = {
  bias: -1.171,
  boilerplate: 1.773,
  softLines: 0.641,
  strongConnector: 0.102,
  dashes: 1.497,
  rhetoric: 0.35,
  contrast: 0.249,
  structure: 0.156,
  llmWords: 0.114,
  particles: -0.236,
  slang: -0.362,
  casualPunct: 0.112,
  firstPerson: -0.038,
  meanSentLen: -0.15,
};

export function logit(f: Features): number {
  let z = WEIGHTS.bias;
  for (const key of Object.keys(f) as Array<keyof Features>) z += WEIGHTS[key] * f[key];
  return z;
}

/** AI concentration of a text, 0 to 99.9 with one decimal. */
export function score(text: string): number {
  if (!text.trim()) return 0;
  const z = logit(analyze(text));
  const raw = MAX_SCORE / (1 + Math.exp(-z));
  const rounded = Math.round(raw * 10) / 10;
  if (!Number.isFinite(rounded)) return 0;
  return Math.min(MAX_SCORE, Math.max(0, rounded));
}
