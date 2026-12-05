import { describe, expect, it } from 'vitest';
import { labelRows, percent } from '../../src/ui/label';
import { LABEL_TEXT } from '../../src/ui/strings/label';

const ing = {
  items: [
    { id: 'canned', count: 5 },
    { id: 'dashes', count: 2 },
  ],
  original: 0.523,
  size: 200,
};

describe('the nutrition table', () => {
  it('puts the AI content first in the table, then the text, then each tell per 100 units', () => {
    expect(labelRows(ing, '91.9', LABEL_TEXT.zh)).toEqual([
      { name: 'AI 浓度', serving: '91.9%', per: '', lead: true },
      { name: '原文含量', serving: '52%', per: '' },
      { name: '预制句子', serving: '5 处', per: '2.5' },
      { name: '破折号', serving: '2 处', per: '1.0' },
    ]);
    expect(labelRows(ing, '91.9', LABEL_TEXT.en)[2]).toEqual({
      name: 'pre-made sentences',
      serving: '5',
      per: '2.5',
    });
  });

  it('names every tell either scorer can find', () => {
    for (const id of [
      'canned',
      'contrast',
      'dashes',
      'connectors',
      'bold',
      'headings',
      'bigWords',
      'emoji',
    ]) {
      expect(LABEL_TEXT.zh.names[id], id).toBeTruthy();
      expect(LABEL_TEXT.en.names[id], id).toBeTruthy();
    }
    expect(LABEL_TEXT.zh.names.rhetoric).toBeTruthy();
  });

  it('keeps shares between 0% and 100%', () => {
    expect(percent(1.4)).toBe('100%');
    expect(percent(-1)).toBe('0%');
  });
});
