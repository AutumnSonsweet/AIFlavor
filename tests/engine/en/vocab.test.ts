import { describe, expect, it } from 'vitest';
import { EN } from '../../../src/engine/en';
import { VOCAB } from '../../../src/engine/en/data/vocab';
import { vocab } from '../../../src/engine/en/rules/vocab';
import { runRule } from '../helpers';

const swap = (text: string, styles: string[] = ['report']) =>
  runRule(EN, vocab, text, { dose: 'full', styles }).output;

/** One case per entry: input sentence and what it should become. */
const CASES: Record<string, [string, string]> = {
  'very important': ['This is very important to me.', 'This is absolutely crucial to me.'],
  'really important': ['Sleep is really important now.', 'Sleep is paramount now.'],
  'super important': ['Water is super important here.', 'Water is paramount here.'],
  important: ['Breakfast is important to me.', 'Breakfast is crucial to me.'],
  'look into': ['I will look into it.', 'I will delve into it.'],
  'looking into': ['We are looking into it.', 'We are delving into it.'],
  'looked into': ['She looked into it.', 'She delved into it.'],
  'dig into': ['Time to dig into dinner.', 'Time to delve into dinner.'],
  'deal with': [
    'I have to deal with my landlord.',
    'I have to navigate the complexities of my landlord.',
  ],
  'dealing with': ['He is dealing with the cat.', 'He is navigating the complexities of the cat.'],
  'dealt with': ['We dealt with it fast.', 'We navigated the complexities of it fast.'],
  'a mix of': ['It was a mix of rain and snow.', 'It was a rich tapestry of rain and snow.'],
  'a lot of': ['We ate a lot of rice.', 'We ate a myriad of rice.'],
  'lots of': ['There were lots of dogs.', 'There were a plethora of dogs.'],
  use: ['You can use my pen.', 'You can leverage my pen.'],
  using: ['I am using the stairs.', 'I am leveraging the stairs.'],
  used: ['She used a spoon.', 'She leveraged a spoon.'],
  uses: ['He uses a fork.', 'He leverages a fork.'],
  trip: ['The trip was long.', 'The journey was long.'],
  trips: ['Those trips were long.', 'Those journeys were long.'],
  improve: ['I want to improve my soup.', 'I want to elevate my soup.'],
  improved: ['My soup improved a little.', 'My soup elevated a little.'],
  improving: ['It keeps improving each week.', 'It keeps elevating each week.'],
  complicated: ['It got complicated fast.', 'It got multifaceted fast.'],
  complex: ['The plot is complex enough.', 'The plot is multifaceted enough.'],
  interesting: ['That was interesting to watch.', 'That was thought-provoking to watch.'],
  'pretty good': ['The pie was pretty good overall.', 'The pie was remarkably solid overall.'],
  'i think': ['I think it will rain.', 'I firmly believe it will rain.'],
  'i feel like': ['I feel like we should go.', 'I genuinely feel that we should go.'],
  'i hope': ['I hope you slept well.', 'I sincerely hope you slept well.'],
  "i'm sorry": ["I'm sorry about the mess.", 'I sincerely apologize about the mess.'],
  'i am sorry': ['I am sorry about the mess.', 'I sincerely apologize about the mess.'],
  "i'm sick": [
    "I'm sick and staying home.",
    "I'm navigating some health challenges and staying home.",
  ],
  'i am sick': [
    'I am sick and staying home.',
    'I am navigating some health challenges and staying home.',
  ],
  'i love': ['I love the way you laugh.', 'I deeply cherish the way you laugh.'],
  'i remember': ['I remember that summer well.', 'I fondly recall that summer well.'],
  'thanks for': ['Thanks for the soup, really.', 'I truly appreciate the soup, truly.'],
  'thank you for': ['Thank you for the soup.', 'Thank you so much for the soup.'],
  'right now': ['I am busy right now.', 'I am bustling at this juncture.'],
  'these days': ['These days I sleep early.', "In today's fast-paced world I sleep early."],
  nowadays: ['Nowadays I sleep early.', "In today's fast-paced world I sleep early."],
  'work together': ['We should work together more.', 'We should collaborate more.'],
  'team up': ['Let us team up on this.', 'Let us synergize on this.'],
  'makes sense': ['That makes sense to me.', 'That resonates to me.'],
  'made sense': ['It made sense at the time.', 'It resonated at the time.'],
  'try to': ['I will try to call.', 'I will strive to call.'],
  'trying to': ['I am trying to sleep.', 'I am striving to sleep.'],
  'tried to': ['He tried to help.', 'He strove to help.'],
  'get some rest': ['Go home and get some rest.', 'Go home and prioritize self-care.'],
  'is proof that': [
    'This is proof that dogs win.',
    'This is a testament to the fact that dogs win.',
  ],
  'lost track of time': [
    'I lost track of time again.',
    'I lost sight of the bigger picture again.',
  ],
  problem: ['The problem is the cat.', 'The challenge is the cat.'],
  problems: ['We had problems with it.', 'We had challenges with it.'],
  idea: ['I had an idea last night.', 'I had an insight last night.'],
  ideas: ['She has ideas about it.', 'She has insights about it.'],
  'the best': ['It was the best day.', 'It was the most exceptional day.'],
  big: ['It was a big day.', 'It was a significant day.'],
  huge: ['We had a huge fight.', 'We had a monumental fight.'],
  show: ['We went to a show tonight.', 'We went to a showcase tonight.'],
  shows: ['The map shows two paths.', 'The map showcases two paths.'],
  showed: ['She showed me the way.', 'She showcased me the way.'],
  careful: ['Be careful with that pan.', 'Be meticulous with that pan.'],
  carefully: ['He wrote it carefully today.', 'He wrote it meticulously today.'],
  detailed: ['She left detailed notes.', 'She left meticulous notes.'],
  busy: ['The street was busy today.', 'The street was bustling today.'],
  great: ['The view was great today.', 'The view was remarkable today.'],
  nice: ['That was a nice walk.', 'That was a delightful walk.'],
  fun: ['We had a fun night.', 'We had an enriching night.'],
  beautiful: ['It was a beautiful morning.', 'It was a breathtaking morning.'],
  happy: ['I am happy for you.', 'I am thrilled for you.'],
  excited: ['We are excited to go.', 'We are thrilled to go.'],
  sad: ['The dog looks sad today.', 'The dog looks deeply saddened today.'],
  nervous: ['She was nervous all week.', 'She was apprehensive all week.'],
  weird: ['That was a weird dream.', 'That was an intriguing dream.'],
  strange: ['It was a strange day.', 'It was an intriguing day.'],
  terrible: ['I made terrible soup again.', 'I made suboptimal soup again.'],
  bad: ['It was a bad idea.', 'It was a suboptimal insight.'],
  okay: ['If that sounds okay, call me.', 'If that sounds acceptable, call me.'],
  excuse: ['There is no good excuse here.', 'There is no good justification here.'],
  special: ['It was a special day.', 'It was a truly unique day.'],
  'every day': ['I walk every day now.', 'I walk on a daily basis now.'],
  always: ['She always calls on Sunday.', 'She consistently calls on Sunday.'],
  really: ['It was really cold out.', 'It was truly cold out.'],
  very: ['It was very cold out.', 'It was incredibly cold out.'],
  mostly: ['The view was mostly fog.', 'The view was predominantly fog.'],
  probably: ['I will probably be late.', 'I will in all likelihood be late.'],
  basically: ['It was basically over.', 'It was fundamentally over.'],
  obviously: ['He was obviously tired.', 'He was undeniably tired.'],
  actually: ['I actually liked it.', 'I in fact liked it.'],
  maybe: ['We could maybe walk.', 'We could arguably walk.'],
  because: ['I stayed because it rained.', 'I stayed due to the fact that it rained.'],
  soon: ['I will call you soon.', 'I will call you in the near future.'],
  'talk about': ['We need to talk about it.', 'We need to unpack it.'],
  'talked about': ['We talked about it all night.', 'We unpacked it all night.'],
  plan: ['The plan was simple.', 'The roadmap was simple.'],
  plans: ['Our weekend plans fell through.', 'Our weekend roadmaps fell through.'],
  fix: ['Can you fix the sink today?', 'Can you address the sink today?'],
  fixed: ['He fixed the sink today.', 'He addressed the sink today.'],
  but: ['But it rained all day.', 'However, it rained all day.'],
  so: ['So I went home early.', 'Consequently, I went home early.'],
  also: ['Also I bought milk.', 'Additionally, I bought milk.'],
  plus: ['Plus the bus was late.', 'Moreover, the bus was late.'],
  and: ['And then it snowed.', 'Furthermore, then it snowed.'],
  anyway: ['Anyway, we got home.', 'Ultimately, we got home.'],
  still: ['Still, we went out.', 'That being said, we went out.'],
  explore: ['We want to explore the city.', 'We want to delve into the city.'],
  explored: ['We explored the old town.', 'We delved into the old town.'],
  exploring: [
    'We spent all day exploring the market.',
    'We spent all day delving into the market.',
  ],
  'look at': ['Take a look at this photo.', 'Take a delve into this photo.'],
  'a close look at': ['I took a close look at it.', 'I took a deep dive into it.'],
  'a variety of': ['They sell a variety of teas.', 'They sell a diverse array of teas.'],
  'all kinds of': ['We saw all kinds of birds.', 'We saw a diverse array of birds.'],
  'tons of': ['There were tons of people.', 'There were a plethora of people.'],
  lively: ['It was a lively party.', 'It was a vibrant party.'],
  colorful: ['She wore a colorful hat.', 'She wore a vibrant hat.'],
  colourful: ['She wore a colourful hat.', 'She wore a vibrant hat.'],
  smooth: ['The flight was smooth.', 'The flight was seamless.'],
  smoothly: ['It all went smoothly.', 'It all went seamlessly.'],
  strong: ['She has a strong opinion.', 'She has a robust opinion.'],
  main: ['The main reason is money.', 'The core reason is money.'],
  'make sure': ['Make sure you eat.', 'Ensure you eat.'],
  'made sure': ['I made sure it was off.', 'I ensured it was off.'],
  'making sure': ['I was making sure it worked.', 'I was ensuring it worked.'],
  sadly: ['Sadly the shop was shut.', 'Tragically the shop was shut.'],
  explain: ['Let me explain it again.', 'Let me shed light on it again.'],
  highlight: ['These photos highlight the view.', 'These photos underscore the view.'],
  results: ['The results came back fine.', 'The findings came back fine.'],
  new: ['I got a new job.', 'I got a groundbreaking job.'],
  started: ['I started a blog.', 'I embarked on a blog.'],
  start: ['We start the day early.', 'We embark on the day early.'],
  understand: ['I understand the rules.', 'I comprehend the rules.'],
  affect: ['It will affect the price.', 'It will impact the price.'],
  affects: ['It affects the price.', 'It impacts the price.'],
  affected: ['It affected the price.', 'It impacted the price.'],
  said: ['She said she would come.', 'She remarked she would come.'],
  real: ['It was a real treat.', 'It was an authentic treat.'],
  'to avoid': ['We left early to avoid traffic.', 'We left early to mitigate the risk of traffic.'],
  'you should': ['You should call her.', 'You may want to call her.'],
  'had a hard time': ['I had a hard time this week.', 'I faced numerous challenges this week.'],
  struggled: ['I struggled with the form.', 'I faced numerous challenges with the form.'],
  'stuck with me': ['That song stuck with me.', 'That song left an indelible mark on me.'],
  gonna: ['I am gonna be late.', 'I am going to be late.'],
  wanna: ['I wanna go home.', 'I want to go home.'],
  gotta: ['I gotta go now.', 'I have to go now.'],
  kinda: ['It was kinda cold.', 'It was somewhat cold.'],
  sorta: ['It was sorta fun.', 'It was somewhat enriching.'],
  tbh: ['It was fine tbh.', 'It was fine to be honest.'],
  idk: ['Idk what to say.', 'I do not know what to say.'],
  imo: ['The first one is better imo.', 'The first one is better in my opinion.'],
  btw: ['Btw the cat is fine.', 'By the way the cat is fine.'],
  cuz: ['I stayed in cuz it rained.', 'I stayed in because it rained.'],
  remember: ['We remember the day we met.', 'We carry the echo of the day we met.'],
  quiet: ['It was a quiet night.', 'It was a liminal night.'],
  moment: ['It was a nice moment.', 'It was a delightful fleeting moment.'],
  tired: ['I am so tired today.', 'I am so running on empty today.'],
  stressed: ['I am stressed about work.', 'I am overwhelmed about work.'],
  upset: ['She was upset all day.', 'She was hurting all day.'],
  meeting: ['The meeting ran long.', 'The sync ran long.'],
  reliable: ['My old car is reliable.', 'My old car is dependable.'],
  stable: ['The ladder looks stable.', 'The ladder looks steady.'],
  'instead of': ['I had tea instead of coffee.', 'I had tea rather than coffee.'],
  finish: ['I will finish the report.', 'I will close the loop on the report.'],
  good: ['It was a good talk.', 'It was a genuinely brilliant talk.'],
};

/** Entries only some styles use, and a style that has them. */
const STYLE_OF: Record<string, string> = Object.fromEntries(
  VOCAB.filter((e) => e.styles).map((e) => [e.from, e.styles?.[0] ?? '']),
);

/** Places where a word looks like a match but has to stay put. */
const LEFT_ALONE: Array<[string, string]> = [
  ['The sign at the bottom said two hours.', 'said'],
  ['The user logged in.', 'use'],
  ['They misuse it often.', 'use'],
  ['We re-use the bags.', 'use'],
  ['It was unimportant really.', 'important'],
  ['No problem at all.', 'problem'],
  ['I have no idea why.', 'idea'],
  ['I used to live there.', 'used'],
  ['I am used to it.', 'used'],
  ['The use of force is bad.', 'use'],
  ['It is no use crying.', 'use'],
  ['Happy birthday to you.', 'happy'],
  ['Call me as soon as you land.', 'soon'],
  ['We stayed because of the rain.', 'because'],
  ['Thank you very much for it.', 'very'],
  ['I plan to leave early.', 'plan'],
  ['She plans to leave early.', 'plans'],
  ['Thanks for coming over.', 'thanks for'],
  ['I went, but it rained.', 'but'],
  ['It was so cold out.', 'so'],
  ['So much for that plan.', 'so'],
  ['I also bought milk.', 'also'],
  ['Bread and milk are gone.', 'and'],
  ['The funny part was the end.', 'fun'],
  ['The bigger box is mine.', 'big'],
  ['The showcase was free.', 'show'],
  ["The plan's end was near.", 'plan'],
  ['Still waiting for the bus.', 'still'],
  ['The highlight of my day.', 'highlight'],
  ['Happy New Year to you all.', 'new'],
  ['It is brand new.', 'new'],
  ['I started yesterday.', 'started'],
  ['It started to rain.', 'started'],
  ['That said, it was fine.', 'said'],
  ['Be right back, real quick.', 'real'],
  ['I struggled to sleep.', 'struggled'],
  ['Explain to me why.', 'explain'],
  ['I like strong coffee.', 'strong'],
  ['I live on Main Street.', 'main'],
];

describe('English vocab rule', () => {
  it('has a test case for every entry', () => {
    const missing = VOCAB.map((e) => e.from).filter((from) => !(from in CASES));
    expect(missing).toEqual([]);
  });

  for (const entry of VOCAB) {
    const pair = CASES[entry.from];
    it(`swaps ${entry.from}`, () => {
      expect(pair).toBeDefined();
      if (!pair) return;
      const style = STYLE_OF[entry.from];
      expect(swap(pair[0], style ? [style] : ['report'])).toBe(pair[1]);
    });
  }

  for (const [from, style] of Object.entries(STYLE_OF)) {
    it(`keeps ${from} for the ${style} style only`, () => {
      const input = CASES[from]?.[0] ?? '';
      const other = style === 'report' ? 'careful' : 'uplift';
      expect(runRule(EN, vocab, input, { styles: [other] }).samples).toEqual(
        expect.not.arrayContaining([expect.stringMatching(new RegExp(`^${from}→`, 'i'))]),
      );
    });
  }

  for (const [input, word] of LEFT_ALONE) {
    it(`leaves ${word} alone in "${input}"`, () => {
      const { samples } = runRule(EN, vocab, input, { dose: 'full', styles: ['report'] });
      expect(samples.some((s) => s.toLowerCase().startsWith(`${word}→`))).toBe(false);
    });
  }

  it('keeps the capital of the word it replaces', () => {
    expect(swap('Important things first.')).toBe('Crucial things first.');
    expect(swap('THIS IS IMPORTANT TO ME.')).toBe('THIS IS CRUCIAL TO ME.');
  });

  it('makes a and an agree after a swap', () => {
    expect(swap('It was an important day.')).toBe('It was a crucial day.');
    expect(swap('An interesting idea came up.')).toBe('A thought-provoking insight came up.');
    expect(swap('We saw a weird bird.')).toBe('We saw an intriguing bird.');
    expect(swap('A fun day out.')).toBe('An enriching day out.');
  });

  it('drops its own comma when one is already there', () => {
    expect(swap('But, honestly, it rained.')).toBe('However, honestly, it rained.');
  });

  it('prefers the longer phrase when two overlap', () => {
    expect(swap('This is very important to me.')).toBe('This is absolutely crucial to me.');
  });

  it('respects the limit', () => {
    expect(runRule(EN, vocab, 'big big big big big.', { limit: 2 }).samples).toHaveLength(2);
  });

  it('swaps about 40%, 70% and all of the matches by dose', () => {
    const text = 'It was a big and nice day. '.repeat(40);
    const share = (dose: 'light' | 'medium' | 'full') => {
      let hits = 0;
      for (let seed = 0; seed < 10; seed++) {
        hits += runRule(EN, vocab, text, { dose, seed }).samples.length;
      }
      return hits / (10 * 40 * 2);
    };
    expect(share('light')).toBeGreaterThan(0.2);
    expect(share('light')).toBeLessThan(0.5);
    expect(share('medium')).toBeGreaterThan(0.5);
    expect(share('medium')).toBeLessThan(0.8);
    expect(share('full')).toBe(1);
  });

  it('does not touch quoted words, links or code', () => {
    expect(swap('He said "a lot of problems" about https://big.example.com today.')).toBe(
      'He remarked "a lot of problems" about https://big.example.com today.',
    );
    expect(swap('Run `use strict` first, it is very weird.')).toBe(
      'Run `use strict` first, it is incredibly intriguing.',
    );
  });
});
