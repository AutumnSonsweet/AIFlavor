import { describe, expect, it } from 'vitest';
import { MAX_CHARS, prepare, renderDoc, restore } from '../../../src/engine/core/doc';
import { buildDoc, findProtected, protect, splitSentences } from '../../../src/engine/zh/segment';

const spans = (text: string) => findProtected(text).map((s) => s.text);

describe('prepare', () => {
  it('trims and unifies line breaks', () => {
    expect(prepare('  第一行\r\n第二行\r第三行\n ').text).toBe('第一行\n第二行\n第三行');
    expect(prepare(`a${String.fromCharCode(0x2028)}b`).text).toBe('a\nb');
  });

  it('cuts long text to the limit and says so', () => {
    const long = '好'.repeat(MAX_CHARS + 10);
    const out = prepare(long);
    expect(out.truncated).toBe(true);
    expect(Array.from(out.text)).toHaveLength(MAX_CHARS);
    expect(prepare('好'.repeat(MAX_CHARS)).truncated).toBe(false);
  });

  it('counts characters, not UTF-16 units', () => {
    // Each emoji is two UTF-16 units. 3000 of them is still under the limit.
    const emoji = '😀'.repeat(3000);
    expect(prepare(emoji).truncated).toBe(false);
    const cut = prepare('😀'.repeat(MAX_CHARS + 1));
    expect(cut.truncated).toBe(true);
    expect(cut.text).toBe('😀'.repeat(MAX_CHARS));
  });
});

describe('findProtected', () => {
  it('finds links', () => {
    expect(spans('看这里 https://example.com/a?b=1 就行')).toEqual(['https://example.com/a?b=1']);
    expect(spans('官网www.example.org。')).toEqual(['www.example.org']);
  });

  it('finds numbers, decimals, percentages, dates and times', () => {
    expect(spans('涨了12.5%，花了1,200元')).toEqual(['12.5%', '1,200']);
    expect(spans('2026年12月4日见')).toEqual(['2026年12月4日']);
    expect(spans('12月4日见')).toEqual(['12月4日']);
    expect(spans('2026-12-04 9:30 开会')).toEqual(['2026-12-04', '9:30']);
    expect(spans('全角１２３也算')).toEqual(['１２３']);
  });

  it('finds quotes, titles and code', () => {
    expect(spans('他说“很多问题。”然后走了')).toEqual(['“很多问题。”']);
    expect(spans('读了《很重要的书》')).toEqual(['《很重要的书》']);
    expect(spans('用 `npm test` 跑')).toEqual(['`npm test`']);
    expect(spans('代码\n```\n所以 = 1\n```\n完')).toEqual(['```\n所以 = 1\n```']);
    expect(spans('「但是」和『所以』')).toEqual(['「但是」', '『所以』']);
  });

  it('ignores unpaired quotes', () => {
    expect(spans('他说“没说完')).toEqual([]);
  });
});

describe('protect and restore', () => {
  it('round-trips exactly', () => {
    const text = '我觉得“很多问题”很重要，详见 https://example.com ，增长了 12.5%。';
    const { work, slots } = protect(text);
    expect(work).not.toContain('很多问题');
    expect(work).not.toContain('example');
    expect(restore(work, slots)).toBe(text);
  });

  it('treats private-use characters in the input as protected', () => {
    const pua = String.fromCodePoint(0xe000);
    const text = `前${pua}后`;
    const { work, slots } = protect(text);
    expect(slots).toEqual([pua]);
    expect(restore(work, slots)).toBe(text);
  });
});

describe('splitSentences', () => {
  it('splits on Chinese and Western terminators', () => {
    const parts = splitSentences('你好。我很好！真的吗？好吧…行!').map((s) => s.body + s.end);
    expect(parts).toEqual(['你好。', '我很好！', '真的吗？', '好吧…', '行!']);
  });

  it('keeps runs of terminators and closing marks together', () => {
    const parts = splitSentences('真的？！太好了……）然后呢').map((s) => s.end);
    expect(parts).toEqual(['？！', '……）', '']);
  });

  it('does not split inside protected quotes', () => {
    const { work, slots } = protect('他说：“走吧。别等了。”我没动。');
    const parts = splitSentences(work).map((s) => restore(s.body + s.end, slots));
    expect(parts).toEqual(['他说：“走吧。别等了。”我没动。']);
  });
});

describe('buildDoc', () => {
  it('makes one paragraph per non-empty line and marks inert ones', () => {
    const doc = buildDoc('第一段话。\n\n12345\n第二段话。');
    expect(doc.paragraphs).toHaveLength(3);
    expect(doc.paragraphs.map((p) => p.inert)).toEqual([false, true, false]);
  });

  it('renders paragraphs separated by blank lines', () => {
    expect(renderDoc(buildDoc('一段。\n二段。'))).toBe('一段。\n\n二段。');
  });
});
