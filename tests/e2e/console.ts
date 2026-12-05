import { type test as base, expect, type Page } from '@playwright/test';

/** Fail any test in the file that logs a console error or throws on the page. */
export function failOnConsoleErrors(test: typeof base): void {
  const problems = new WeakMap<Page, string[]>();

  test.beforeEach(async ({ page }) => {
    const list: string[] = [];
    problems.set(page, list);
    page.on('console', (m) => {
      if (m.type() === 'error') list.push(m.text());
    });
    page.on('pageerror', (e) => list.push(e.message));
  });

  test.afterEach(async ({ page }) => {
    expect(problems.get(page) ?? []).toEqual([]);
  });
}
