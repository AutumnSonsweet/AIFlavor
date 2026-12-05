import type { Page } from '@playwright/test';

/** The meter's final reading. The screen-reader line has it before the number finishes counting. */
export async function reading(page: Page): Promise<number> {
  const line = (await page.locator('#meter-sr').textContent()) ?? '';
  return Number(line.match(/[\d.]+(?=%)/)?.[0]);
}

/** Share of the earlier text's tokens (words, or Han characters) still in the later one. */
export function kept(before: string, after: string, token: RegExp): number {
  const tokens = (text: string) => text.replace(/\*\*/g, '').toLowerCase().match(token) ?? [];
  const left = new Map<string, number>();
  for (const t of tokens(after)) left.set(t, (left.get(t) ?? 0) + 1);
  const was = tokens(before);
  let hits = 0;
  for (const t of was) {
    const n = left.get(t) ?? 0;
    if (n > 0) {
      hits++;
      left.set(t, n - 1);
    }
  }
  return hits / Math.max(was.length, 1);
}

/** Press 再来一勺 and read the meter in the same task, before it starts counting. */
export function spoonAndPeek(page: Page): Promise<number> {
  return page.evaluate(() => {
    document.getElementById('spoon')?.click();
    return Number(document.getElementById('meter-num')?.textContent);
  });
}
