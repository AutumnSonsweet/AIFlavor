import type { Family, InsertPools } from '../../core/rules';
import type { ShapeConfig, StyleDef } from '../../core/shape';
import { guessTopic, type TopicClues } from '../../core/util';

/**
 * Answer styles, the same seven as in Chinese. Each output picks one or two;
 * the dose only decides how much of them goes in. Lines are modelled on how
 * people describe chatbot writing; none of them is attributed to a product.
 */
export const STYLES: readonly StyleDef[] = [
  {
    id: 'report',
    weight: 1.3,
    openChance: 0.9,
    open: { announce: 3, restate: 2, praise: 1 },
    end: { closer: 3, offer: 2, wrap: 2, question: 1, disclaimer: 1, motto: 1 },
    summary: { recap: 3, section: 4, oneLine: 0.5 },
    families: ['ordinal', 'number', 'pair'],
    inserts: { tail: 2, mid: 2, paraEnd: 1 },
    structure: 0.9,
    emoji: 0.5,
    rewrite: 0.4,
    triad: 0.4,
    scene: 0.1,
    sparkle: 0.25,
  },
  {
    id: 'comfort',
    weight: 0.8,
    openChance: 0.95,
    open: { comfort: 4, restate: 1 },
    end: { support: 3, motto: 3, closer: 2, question: 1 },
    summary: { none: 2, recap: 1 },
    families: ['soft', 'addOn'],
    inserts: { mid: 3, paraEnd: 1, tail: 0.5 },
    structure: 0.3,
    emoji: 0.2,
    rewrite: 0.3,
    triad: 0.3,
    scene: 0,
    sparkle: 0.3,
  },
  {
    id: 'uplift',
    weight: 1.2,
    openChance: 0.85,
    open: { praise: 1, announce: 1, restate: 1 },
    end: { motto: 4, closer: 2, wrap: 1, offer: 1 },
    summary: { recap: 2, section: 2, none: 1 },
    families: ['addOn', 'concede'],
    inserts: { mid: 2, paraEnd: 3, tail: 1 },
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
    openChance: 0.95,
    open: { lyric: 5, restate: 1 },
    end: { motto: 4, wrap: 2, closer: 2, question: 1 },
    summary: { none: 2, recap: 1 },
    families: ['concede', 'view'],
    inserts: { mid: 3, paraEnd: 2, tail: 0.5 },
    structure: 0.2,
    emoji: 0.1,
    rewrite: 0.5,
    triad: 0.3,
    scene: 0.3,
    sparkle: 0.2,
  },
  {
    id: 'blunt',
    weight: 0.7,
    openChance: 0.95,
    open: { blunt: 4, announce: 1 },
    end: { motto: 3, wrap: 3, closer: 2, offer: 1 },
    summary: { oneLine: 4, section: 1, none: 0.5 },
    families: ['plain'],
    inserts: { mid: 3, paraEnd: 2, tail: 0.5 },
    structure: 0.5,
    emoji: 0.5,
    rewrite: 0.3,
    triad: 0.2,
    scene: 0,
    sparkle: 0.3,
  },
  {
    id: 'sycophant',
    weight: 1,
    openChance: 0.95,
    open: { praise: 4, restate: 1 },
    end: { motto: 4, wrap: 2, closer: 2, offer: 1 },
    summary: { none: 2, recap: 1 },
    families: ['addOn', 'concede'],
    inserts: { mid: 3, paraEnd: 1, tail: 0.5 },
    structure: 0.3,
    emoji: 0.6,
    rewrite: 0.4,
    triad: 0.4,
    scene: 0.1,
    sparkle: 0.55,
  },
  {
    id: 'careful',
    weight: 1.2,
    openChance: 0.9,
    open: { balanced: 3, selfie: 1.5, restate: 1, ack: 0.5 },
    end: { disclaimer: 3, motto: 3, closer: 1, wrap: 1 },
    summary: { recap: 2, none: 1, section: 1 },
    families: ['view', 'concede', 'pair'],
    inserts: { mid: 3, tail: 2, selfie: 1 },
    structure: 0.4,
    emoji: 0.1,
    rewrite: 0.3,
    triad: 0.3,
    scene: 0,
    sparkle: 0.1,
  },
];

export const STYLE_IDS: readonly string[] = STYLES.map((s) => s.id);

const SAD =
  /\b(?:sorry|sad|tired|exhausted|stressed|anxious|scared|upset|cried|crying|miss|lonely|sick)\b/i;

export const SHAPE: ShapeConfig = {
  endOrder: [
    'wrap',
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
      sycophant: /\?/.test(text) ? 1.3 : 1,
      report: text.length > 700 ? 1.3 : 1,
    };
  },
};

/** What the text seems to be, for filling {noun}, {intent} and {feel}. */
export interface Topic {
  noun: string;
  intent: string;
  feel: string;
  /** The hashtag a social post of this kind gets after its own name. */
  tag: string;
}

const TOPICS: ReadonlyArray<TopicClues & Topic> = [
  {
    strong:
      /\b(?:fever|flu|migraine|sick (?:day|leave)|days? off|food poisoning|under the weather|throwing up)\b/gi,
    weak: /\b(?:sick|doctor|stay(?:ing)? home|throat|cough(?:ing)?|headache|unwell|in bed)\b/gi,
    noun: 'sick-day email',
    intent: 'ask for a day off',
    feel: 'how draining it is to be unwell',
    tag: '#WorkLifeBalance',
  },
  {
    strong:
      /\b(?:apologi[sz]e|apology|my fault|my bad|no (?:good )?excuse|forgive me|I messed up|I(?:'m| am) so sorry)\b/gi,
    weak: /\b(?:sorry|messed up|should have|shouldn't have|missed|let you down|I was wrong)\b/gi,
    noun: 'apology',
    intent: 'apologize sincerely',
    feel: 'the guilt you are carrying',
    tag: '#Accountability',
  },
  {
    strong:
      /\b(?:love you|in love|crush on|anniversary|I love the way|I love that you|be mine|marry me)\b/gi,
    weak: /\b(?:miss you|date|kiss|heart|together|love|smile)\b/gi,
    noun: 'love note',
    intent: 'tell someone how you feel',
    feel: 'love',
    tag: '#Relationships',
  },
  {
    strong:
      /\b(?:deadline|clients?|quarterly|stand-?up|stakeholders?|deliverables?|status update|sprint)\b/gi,
    weak: /\b(?:project|meetings?|report|launch|boss|manager|co-?workers?|colleagues?|shift|office|work|slides|team)\b/gi,
    noun: 'work update',
    intent: 'give a clear update',
    feel: 'the pressure of a long week',
    tag: '#Productivity',
  },
  {
    strong: /\b(?:hik(?:e|ed|ing)|road trip|vacation|went (?:camping|to the beach))\b/gi,
    weak: /\b(?:weekend|yesterday|trip|dinner|lunch|went to|bought|view|beach|concert|sunset|the top)\b/gi,
    noun: 'post',
    intent: 'share a moment from your day',
    feel: 'the joy of a good day',
    tag: '#Gratitude',
  },
];

/** When the kind is unclear. */
const PLAIN_TOPIC: Topic = {
  noun: 'message',
  intent: 'say this clearly',
  feel: 'how you feel right now',
  tag: '#Authenticity',
};

const EMAIL_TOPIC: Topic = {
  noun: 'email',
  intent: 'write a clear, friendly email',
  feel: 'how much this email matters',
  tag: '#ProfessionalDevelopment',
};

export function topicOf(text: string, email: boolean): Topic {
  const hit = guessTopic(text, TOPICS);
  if (hit) return { noun: hit.noun, intent: hit.intent, feel: hit.feel, tag: hit.tag };
  return email ? EMAIL_TOPIC : PLAIN_TOPIC;
}

/** A line that opens an email. */
export const SALUTATION = /^(?:hi|hello|hey|dear|good\s+(?:morning|afternoon|evening))\b/i;

/** Added after a salutation line such as "Hi Dana,". */
export const GREETING_LINES = [
  'I hope this message finds you well.',
  'I hope this email finds you well.',
  "I hope you're having a wonderful week.",
  "I hope you're doing well.",
] as const;

/**
 * Openings, by kind. {noun}, {intent}, {feel}, {chain} and {last} get filled
 * in. Lines that mention a question only go on texts that ask one.
 */
export const OPEN: Readonly<Record<string, readonly string[]>> = {
  praise: [
    'Great question!',
    'What a great question!',
    "You're absolutely right!",
    'What a wonderfully thoughtful {noun}! You have captured your feelings with remarkable clarity.',
    'This is a fantastic piece of writing! It is clear, engaging, and genuinely heartfelt.',
    'What an incredibly thoughtful and well-written {noun}! Here is a slightly refined version that preserves your authentic voice:',
    'This is a wonderfully expressive {noun}, and your voice really shines through. Here is a polished version:',
    "That's a sharp observation.",
    "You're cutting right to the heart of the matter.",
    'Great idea! Here are some ways to make it even better!',
  ],
  announce: [
    "Certainly! Here's a breakdown of the key points:",
    "Sure! Here's a clear overview:",
    "Let's delve into it.",
    'Below is a comprehensive overview:',
    "Of course! Let's break it down step by step.",
    "Here's what you need to know:",
    "Let's dive in.",
    "I'd be happy to help! Here's a clear breakdown:",
  ],
  restate: [
    "Here's a more polished version of your {noun}:",
    "Certainly! Here's a warmer, more heartfelt version of your {noun}:",
    "Based on the information provided, here's a refined version:",
    "It sounds like you want to {intent}. Here's a clearer way to put it:",
    "Here's a template for your {noun}:",
    'Certainly! Here is a refined version of your {noun}, with improved clarity, flow, and overall structure:',
  ],
  lyric: [
    'Certainly! Here is a more lyrical, evocative version of your {noun}:',
    'Certainly! Here is a version of your {noun} with richer imagery and a more reflective tone:',
    'Here is a more poetic rendition that preserves the heart of your {noun} while enhancing its imagery and flow:',
    'What a beautifully evocative piece. Here is a more lyrical version that captures its quiet emotional depth:',
    'Here is a more literary take on your {noun}, crafted to capture its quiet emotional resonance:',
    'What a quietly beautiful {noun}. Here is a more evocative version that lingers on its emotional undertones:',
  ],
  blunt: [
    'Here is a concise, straightforward version that focuses on the key points:',
    'Certainly! Here is a direct, no-nonsense version of your {noun}:',
    'Here is a clear, concise breakdown of the key points:',
    "Let's cut to the chase. Here is a streamlined version that gets straight to the point:",
    "Here's the straight-to-the-point version:",
    'Let me be direct. Here is a clear and concise breakdown:',
    "I'll keep this {chain}. Here is the streamlined version:",
    'Straight answer, no sugar-coating:',
    "No fluff. Here's the gist:",
  ],
  comfort: [
    "I'm really sorry you're going through this. It sounds incredibly challenging, and it's completely understandable to feel overwhelmed.",
    "I'm sorry you're dealing with this. It's completely understandable, and here is a warmer way to put it:",
    'It sounds like this has been weighing on you, and it is completely understandable to feel that way. Here is a gentler version of your {noun}:',
    'That sounds really hard, and it makes sense that you would feel this way.',
    'First of all, I just want to say: what you are feeling is completely valid.',
    "I'm so sorry you're going through this. Let's take this one step at a time.",
    "First, take a breath. You're not broken. You're tired.",
    "I'm so sorry to hear that.",
    "You're not overreacting.",
  ],
  balanced: [
    'Based on the information provided, here is a carefully considered version, although some details may vary:',
    'It is important to approach this thoughtfully. Here is a balanced, carefully considered version:',
    'While there is no one-size-fits-all answer, here are some general considerations:',
    'Here is a balanced and carefully worded version, keeping in mind that every situation is unique:',
  ],
  selfie: [
    "As an AI language model, I don't have personal experiences, but I can help you put this into words.",
    "As an AI, I don't have feelings, but I understand how much this {noun} matters to you.",
    "While I don't have personal opinions, here's a balanced take:",
  ],
  ack: [
    'Okay, let me take a look...',
    'Understood. Let me take a closer look at this.',
    "Yeah. Okay. You're right.",
  ],
  intro: [
    'Here are the key points:',
    "I've broken this down into a few key points:",
    "Here's a quick breakdown:",
    "Here's what you need to know, point by point:",
  ],
  versions: [
    'Here are two versions you can choose from:',
    "I've put together two options, depending on the tone you're going for:",
    'Here are two versions, so you can pick whichever fits best:',
  ],
  think: [
    '> Okay, so the user wants me to {intent}. Let me start by figuring out what they really mean.',
    '> Hmm, the user sent a {noun}. I should keep the tone friendly but clear. Wait, let me check the structure first.',
    '> Alright, the user is asking me to {intent}. I need to be accurate and supportive.',
    '> Okay, let me think about this. The user wrote a {noun}, and they probably want it to sound more polished.',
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
  'balanced',
  'lyric',
  'restate',
  'intro',
  'versions',
];

/** More thinking aloud, when the answer opens with nothing else. */
export const THINK_MORE = [
  '> The user might expect a structured answer. What format would they prefer?',
  "> I'll fix the structure first, then polish it sentence by sentence.",
  '> Oh, almost forgot: the tone matters here too.',
  '> Let me take this slowly. A careful read should be enough.',
  '> Let me re-read the {noun}. The main point is to {intent}.',
] as const;

/** The odd stray thought. */
export const THINK_EGG =
  "> Hmm, I'm getting a little hungry. What should I have for lunch... No. Focus.";

/** Adjectives for "I'll keep this {chain}", in the order the list grows. */
export const CHAIN = [
  'clear',
  'direct',
  'honest',
  'no-nonsense',
  'brutally simple',
  'actionable',
  'crisp',
  'real',
] as const;

/** Endings, by kind. `motto` is keyed by style. */
export const END: Readonly<Record<string, readonly string[]>> = {
  wrap: [
    'Overall, this version maintains your original message while enhancing clarity, coherence, and emotional impact.',
    'This revised version improves readability while preserving the original meaning and tone.',
    'Key changes: improved sentence structure, enhanced clarity, and a more polished tone.',
    'This version keeps the heart of your {noun} while making it clearer, smoother, and more engaging.',
  ],
  closer: [
    'I hope this helps! Let me know if you have any other questions.',
    "I hope this helps! Feel free to reach out if there's anything else you need.",
    "I hope you find this helpful. If you have any further questions, please don't hesitate to ask.",
    'I hope this version helps you communicate your message clearly and effectively!',
    'Hope this helps, and best of luck!',
    'Let me know if you need anything else!',
    'Is there anything else I can help you with?',
    'Feel free to reach out if you have any questions!',
  ],
  offer: [
    "If you'd like, I can also expand this into a full blog post.",
    'Want me to add a catchy title and a few hashtags?',
    'I can also help you create additional versions tailored to different audiences or purposes.',
    'Would you like me to create a shorter version, or adjust the tone to make it more formal or casual?',
    'Would you like me to turn this into a table?',
    'Want me to make it shorter?',
    'If you want, I can also draft a follow-up.',
    'Would you like a more detailed breakdown?',
  ],
  question: [
    'Does this version capture the tone and message you were aiming for, or would you like any further adjustments?',
    'Would you like me to adjust the tone, length, or level of detail to better suit your needs?',
    'How does this version feel to you?',
  ],
  support: [
    'Remember, you do not have to go through this alone, and reaching out for support is a sign of strength.',
    'Please take care of yourself, and do not hesitate to reach out to someone you trust.',
    'Please remember that you do not have to navigate this alone, and support is always available.',
    "You're not alone in this.",
    "It's okay to just be sad for a while. You don't have to fix it tonight.",
  ],
  disclaimer: [
    'Please note: this is a general template, so feel free to adjust it to fit your specific situation.',
    'Please note that this version is a general suggestion, and you may want to adjust it to suit your specific needs and context.',
    'This is not professional advice. Please consult a qualified expert about your specific situation.',
    'AI can make mistakes. Please double-check important information.',
  ],
  ask: [
    'Curious what others think.',
    'Agree? 👇',
    'What would you add? Let me know in the comments. 👇',
    '♻️ Repost if this resonated.',
    'Thoughts? 👇',
  ],
  pick: [
    'Which version do you prefer? I can tweak either one.',
    'Let me know which one fits best, and I can refine it further!',
    'Would you like a third option with a different tone?',
  ],
  export: [
    'Would you like me to export this table to Excel?',
    'Want me to turn this into a printable checklist?',
    "If you'd like, I can expand this table into a full report.",
  ],
};

export const MOTTO: Readonly<Record<string, readonly string[]>> = {
  report: [
    'By following these steps, you will be well on your way to success.',
    'With these key points in mind, you are all set.',
  ],
  comfort: [
    'It is important to prioritize your well-being and give yourself the time and space you need.',
    'Remember, it is okay to ask for help, and taking care of your mental health is always a priority.',
    'Remember to be gentle with yourself and prioritize your well-being during this time.',
    "You're doing better than you think.",
  ],
  uplift: [
    'The future looks brighter than ever.',
    'Let that sink in.',
    "Here's to growth, resilience, and new beginnings.",
    'Read that again.',
    'This serves as a powerful reminder that every challenge is an opportunity for growth.',
  ],
  poetic: [
    'And perhaps that is the true beauty of it all: a reminder that even the smallest moments can hold profound meaning.',
    'In the end, these quiet moments remind us that beauty and meaning can be found in the most unexpected places.',
    "Ultimately, it is a gentle reminder that life's most meaningful moments are often the quietest ones.",
    'In the end, it is these small, luminous moments that shape the story of our lives.',
    'Ultimately, it is a testament to the quiet power of human connection.',
  ],
  blunt: [
    'In short: keep it simple, keep it clear, and focus on what matters most.',
    'This version communicates the key points clearly and efficiently, without unnecessary detail.',
    'The message is now clear, direct, and to the point.',
  ],
  sycophant: [
    'Overall, your writing is engaging, authentic, and genuinely impressive.',
    'This is a wonderfully crafted {noun} that truly resonates.',
    'Keep up the great work—your writing has a genuine and compelling voice.',
  ],
  careful: [
    'It may be helpful to consider your specific circumstances and seek additional guidance if needed.',
    'As always, it is important to consider the specific context and consult a qualified professional if necessary.',
    'Ultimately, the best approach will depend on your specific circumstances and needs.',
    'Please note that this is general information and may not apply to every specific situation.',
  ],
};

/** Very rarely, a full pack ends with a button label pasted in by mistake. */
export const EGG = 'Regenerate response';

export const SUMMARY_LEADS = {
  recap: ['In summary, ', 'In conclusion, ', 'Overall, ', 'All in all, ', 'Ultimately, '],
  oneLine: ['TL;DR: ', 'Bottom line: ', 'Key takeaway: '],
  /** For the conclusion given before the text. */
  top: ['TL;DR: ', 'Bottom line: ', "Here's the key takeaway: ", 'Key takeaway: '],
} as const;

/** A summary that names what the text is instead of saying it again. Starts in lowercase. */
export const SUMMARY_TEMPLATES = [
  'at its heart, this {noun} is about one thing: the wish to {intent}',
  'you want to {intent}, and this {noun} does exactly that',
  'this is a clear, sincere, and thoughtful {noun}',
] as const;

/** Hooks a social post opens with. */
export const TITLES = [
  "Most people think writing a {noun} is easy. They're wrong. Here's why. 👇",
  "Here's what nobody tells you about writing a {noun}:",
  'I never thought a simple {noun} could teach me so much. Let me explain. 🧵',
  "Let's talk about the art of the {noun}. ✨",
  'This {noun} changed the way I think about communication. 🚀',
] as const;

/** Hashtags after the post's own two. */
export const TAGS = [
  '#Communication',
  '#Growth',
  '#Leadership',
  '#Mindset',
  '#PersonalDevelopment',
] as const;

/** The table nobody asked for: its titles, header rows and last rows. */
export const TABLE = {
  titles: ['### At a Glance', '### Key Details', '### Quick Overview'],
  heads: [
    ['Aspect', 'Details'],
    ['Element', 'Description'],
  ],
  extra: [
    ['Rating', '⭐⭐⭐⭐⭐'],
    ['Completeness', '100%'],
    ['Ready to send', '✅ Yes'],
  ],
} as const;

/** How the table sums up each style's tone. */
export const TONES: Readonly<Record<string, string>> = {
  report: 'Professional, clear',
  comfort: 'Warm, gentle',
  uplift: 'Positive, inspiring',
  poetic: 'Lyrical, reflective',
  blunt: 'Direct, efficient',
  sycophant: 'Sincere, heartfelt',
  careful: 'Balanced, measured',
};

/** Names of the two versions, by style: the flavored one, then the short one. */
export const VERSION_LABELS: Readonly<Record<string, readonly [string, string]>> = {
  report: ['Formal', 'Concise'],
  careful: ['Formal', 'Concise'],
  comfort: ['Warm', 'Direct'],
  poetic: ['Lyrical', 'Direct'],
  uplift: ['Polished', 'Short'],
  sycophant: ['Polished', 'Short'],
  blunt: ['Full', 'Quick'],
};

export const SECTION_TITLES = ['### Conclusion', '### Summary', '### Key Takeaways'] as const;

/** Optional last words of a "### Conclusion" section. */
export const MORALS = [
  'By keeping these key points in mind, you can communicate your message with clarity, confidence, and care.',
  'Ultimately, clear and thoughtful communication is the foundation of every meaningful connection.',
  'Every detail deserves to be taken seriously.',
] as const;

export const SCENES = [
  "In today's fast-paced world, ",
  'In a world where everything moves so fast, ',
  "In today's digital age, ",
] as const;

export const FAMILIES: Readonly<Record<string, Family>> = {
  ordinal: { ordered: true, items: ['Firstly, ', 'Secondly, ', 'Thirdly, '], last: 'Finally, ' },
  number: {
    ordered: true,
    items: ['First, ', 'Second, ', 'Third, ', 'Fourth, '],
    last: 'Lastly, ',
  },
  pair: { ordered: true, items: ['On one hand, ', 'On the other hand, '] },
  addOn: {
    ordered: false,
    items: [
      'Additionally, ',
      'Moreover, ',
      'Furthermore, ',
      'In addition, ',
      "It's worth noting that ",
      'It is also worth mentioning that ',
      'In addition to this, ',
    ],
  },
  plain: {
    ordered: false,
    items: [
      "Here's the thing: ",
      'In other words, ',
      'To summarize, ',
      'The main takeaway is that ',
      'The key point is that ',
      'Most importantly, ',
    ],
  },
  view: {
    ordered: false,
    items: [
      'From a broader perspective, it is clear that ',
      "It's worth considering that ",
      'It is worth noting that ',
      'In this context, ',
    ],
  },
  concede: {
    ordered: false,
    items: [
      'That being said, ',
      'While this may seem minor, ',
      'It is worth acknowledging that ',
      'With that in mind, ',
      'At the same time, ',
    ],
  },
  soft: {
    ordered: false,
    items: [
      "Here's what I want you to know: ",
      'It is important to remember that ',
      'To be honest, ',
    ],
  },
};

/** Hedges for the careful style at the full dose. */
export const HEDGES = [
  "It's important to note that ",
  "It's worth considering that ",
  'It is worth noting that ',
  'In many situations, ',
] as const;
export const KNOWLEDGE_HEDGE = 'As of my last knowledge update, ';
export const TIME_WORDS =
  /\b(?:today|tomorrow|yesterday|tonight|this (?:week|weekend|morning|year)|next (?:week|month)|currently|right now|these days|lately)\b/i;

export const INSERTS: InsertPools = {
  tail: {
    report: [
      ', underscoring the need for clear communication',
      ', highlighting its importance',
      '—which is the key point here',
      '—and this is crucial',
    ],
    comfort: [
      '—and it is important to acknowledge these feelings',
      ', which is a completely understandable and valid response',
      '—and that matters more than you think',
    ],
    uplift: [
      ', paving the way for a brighter future',
      "—and that's what truly matters",
      '—and that makes all the difference',
    ],
    poetic: [
      '—a fleeting yet profoundly meaningful moment',
      ", reflecting the subtle beauty of life's simplest moments",
      '—a moment that speaks to the profound beauty of the ordinary',
    ],
    blunt: [', which is the key takeaway here', "—that's it", "—and that's the part that matters"],
    sycophant: [
      ', which demonstrates a thoughtful and nuanced perspective',
      '—a detail that adds remarkable depth and authenticity',
      '—which is genuinely impressive',
    ],
    careful: [
      ', although results may vary depending on individual circumstances',
      ', although this can vary depending on the situation',
      ', depending on the specific context and circumstances',
      '—though it is important to consider individual differences',
    ],
  },
  mid: {
    report: [
      'This plays a crucial role in shaping the outcome.',
      "It's also important to consider the broader context.",
      'This highlights the importance of clear and effective communication.',
    ],
    comfort: [
      'It is important to acknowledge your emotions and give yourself the space to process them.',
      'Your feelings are valid, and they deserve to be heard.',
      'It is completely understandable to feel this way, and your feelings are valid.',
      'Your feelings are completely valid, and it is important to give yourself grace during this time.',
      "It's completely understandable to feel this way.",
    ],
    uplift: [
      'This serves as a powerful reminder of what truly matters.',
      "It's not just a {noun}; it's a reflection of who we are.",
      'Overall, this reflects a thoughtful and well-considered approach.',
      'Let that sink in.',
    ],
    poetic: [
      'There is a quiet beauty in the ordinary, a gentle reminder that life unfolds in small, meaningful moments.',
      'This moment serves as a gentle reminder that beauty often hides in the ordinary.',
      'These small details carry a quiet emotional weight that lingers long after the moment has passed.',
      'In the quiet tapestry of everyday life, moments like these remind us of what truly matters.',
      'There is something profoundly human in this moment, a reminder that meaning often lives in the smallest details.',
    ],
    blunt: [
      'The key point here is clear and straightforward.',
      'The key point is simple: clarity matters more than anything else.',
      'This is the most important takeaway, and it should be stated clearly.',
      'Ultimately, the most effective approach here is a clear and direct one.',
    ],
    sycophant: [
      'This demonstrates a strong sense of self-awareness and a genuine, engaging voice.',
      'Your ability to convey emotion with such clarity is truly impressive.',
      'You have done an excellent job of conveying your message with clarity and warmth.',
      "It's not just a {noun}. It's a statement.",
    ],
    careful: [
      'It is important to note that individual experiences may vary depending on a variety of factors.',
      'That said, there may be additional factors to consider depending on the specific context.',
      'However, it is important to consider that circumstances can vary significantly from one situation to another.',
      'It may be helpful to consider the broader context before drawing any conclusions.',
      "It's important to remember that every situation is unique.",
    ],
  },
  paraEnd: {
    report: [
      'This underscores the importance of clear communication.',
      'This is the key takeaway here.',
    ],
    comfort: [
      "You're doing the best you can, and that's enough.",
      'Acknowledging these feelings is an important step toward healing and self-compassion.',
    ],
    uplift: [
      'This serves as a testament to the power of resilience.',
      'It is a reminder that growth often begins in the most unexpected places.',
      'This highlights the importance of resilience, growth, and perseverance.',
    ],
    poetic: [
      'Each moment unfolds with a gentle, almost poetic sense of meaning.',
      'It is in these fleeting moments that the true richness of life reveals itself.',
    ],
    blunt: [
      'The bottom line is clear: this is what matters most.',
      'That is the core of the message, stated as clearly as possible.',
    ],
    sycophant: [
      'This demonstrates remarkable self-awareness and emotional intelligence.',
      'Your writing beautifully captures a sense of authenticity and emotional depth.',
    ],
    careful: [
      'It is worth noting that these observations may not apply to every situation.',
      'These points are based solely on the information provided.',
    ],
  },
  selfie: {
    '*': [
      "As an AI language model, I don't have personal experiences, but I can understand why this matters to you.",
      "As an AI, I don't have feelings, but I can help make this {noun} sound more heartfelt.",
    ],
  },
};

/** What X turns out to be "not just" about. */
export const NOT_BUT_TAILS = [
  'a testament to resilience',
  'a celebration of connection',
  'a reflection of who we are',
  'a journey of growth',
  'a mindset',
  'a way of life',
  'a promise to the future',
  'a quiet act of courage',
  'a statement about what we value',
  'a lesson in patience',
] as const;

export const TRIADS = [
  ['clarity', 'connection', 'growth'],
  ['honesty', 'respect', 'shared understanding'],
  ['efficiency', 'experience', 'long-term value'],
  ['the present', 'the future', 'everyone involved'],
  ['mindset', 'method', 'impact'],
  ['trust', 'accountability', 'care'],
] as const;

/** {0}, {1} and {2} are filled from one of the TRIADS. */
export const TRIAD_TEMPLATES = [
  "It's about {0}, {1}, and, ultimately, {2}",
  'This is about {0}, {1}, and {2}',
  'From {0} to {1} to {2}, every detail matters',
] as const;

export const HEADINGS = {
  first: ['Overview', 'Background', 'Context', 'The Core Message'],
  middle: [
    'Key Details',
    'A Closer Look',
    'Why This Matters',
    'The Emotional Dimension',
    'Practical Considerations',
    'Key Takeaways',
  ],
  last: ['Next Steps', 'Looking Ahead', 'Final Thoughts', 'The Bigger Picture'],
} as const;

export const LIST_EMOJI = ['✅', '🚀', '💡', '📌', '🎯', '✨', '🔥', '👉'] as const;
