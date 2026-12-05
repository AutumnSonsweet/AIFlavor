import { expect, type Page, test } from '@playwright/test';
import { failOnConsoleErrors } from './console';

failOnConsoleErrors(test);

const SITE = 'https://autumnsonsweet.github.io/AIFlavor/';

const PAGES = [
  {
    path: './',
    url: SITE,
    title: 'AI 味精',
    tagline: '本品含人工智能香精，不含人工智能。',
    locale: 'zh_CN',
    image: `${SITE}og-zh.png`,
    sample: '情书',
    go: '加味精',
  },
  {
    path: 'en/',
    url: `${SITE}en/`,
    title: 'AI Flavoring',
    tagline: 'Contains AI flavoring. Contains no AI.',
    locale: 'en_US',
    image: `${SITE}og-en.png`,
    sample: 'a love note',
    go: 'Season it',
  },
];

const meta = (page: Page, key: string) =>
  page.locator(`meta[property="${key}"], meta[name="${key}"]`).first();

for (const p of PAGES) {
  test(`${p.path} ships its name, mark and share card in the HTML`, async ({ browser }) => {
    // With scripts off, whatever is on screen came from the HTML itself.
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: 'http://localhost:5173/AIFlavor/',
    });
    const page = await context.newPage();
    await page.goto(p.path);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('#brand')).toHaveText(p.title);
    await expect(page.locator('#tagline')).toHaveText(p.tagline);
    await expect(page.locator('#mark svg')).toHaveCount(1);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      'href',
      /^data:image\/svg\+xml,/,
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      '/AIFlavor/apple-touch-icon.png',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', p.url);
    await expect(page.locator('link[hreflang="zh-CN"]').first()).toHaveAttribute('href', SITE);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `${SITE}en/`,
    );
    await expect(meta(page, 'og:title')).toHaveAttribute('content', p.title);
    await expect(meta(page, 'og:url')).toHaveAttribute('content', p.url);
    await expect(meta(page, 'og:locale')).toHaveAttribute('content', p.locale);
    await expect(meta(page, 'og:image')).toHaveAttribute('content', p.image);
    await expect(meta(page, 'twitter:card')).toHaveAttribute('content', 'summary_large_image');
    await expect(meta(page, 'twitter:image')).toHaveAttribute('content', p.image);
    await context.close();
  });
}

test('the touch icon and both share cards are served at their sizes', async ({ page }) => {
  await page.goto('./');
  const sizes = await page.evaluate(async () => {
    const load = (src: string) =>
      new Promise<number[]>((done, fail) => {
        const img = new Image();
        img.onload = () => done([img.naturalWidth, img.naturalHeight]);
        img.onerror = () => fail(new Error(src));
        img.src = src;
      });
    return Promise.all(
      ['apple-touch-icon.png', 'og-zh.png', 'og-en.png'].map((f) => load(`/AIFlavor/${f}`)),
    );
  });
  expect(sizes).toEqual([
    [180, 180],
    [1200, 630],
    [1200, 630],
  ]);
});

test.describe('for a browser that asks for English', () => {
  test.use({ locale: 'en-US' });

  test('the Chinese page offers the English one until told not to', async ({ page }) => {
    await page.goto('./');
    const hint = page.locator('#en-hint');
    await expect(hint).toBeVisible();
    await expect(hint.getByRole('link')).toHaveAttribute('href', 'en/');
    await hint.getByRole('button', { name: 'Dismiss' }).click();
    await expect(hint).toBeHidden();
    await page.reload();
    await expect(page.locator('#brand')).toHaveText('AI 味精');
    await expect(hint).toBeHidden();
  });

  test('nobody gets redirected', async ({ page }) => {
    await page.goto('./');
    await expect(page).toHaveURL(/\/AIFlavor\/$/);
  });
});

test('a browser that asks for Chinese gets no hint', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#en-hint')).toBeHidden();
});

test('the phone layout is one column', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '请假条' }).click();
  await page.getByRole('button', { name: '加味精' }).click();
  const input = await page.locator('.panel-input').boundingBox();
  const result = await page.locator('#result').boundingBox();
  expect(input && result).toBeTruthy();
  if (!input || !result) return;
  expect(result.y).toBeGreaterThan(input.y + input.height - 1);
  expect(Math.abs(result.x - input.x)).toBeLessThan(2);
});

test.describe('on wide screens', () => {
  for (const width of [1280, 1440, 1920, 2560]) {
    for (const p of PAGES) {
      test(`${p.path} at ${width}px keeps the reading column centred and capped`, async ({
        browser,
      }) => {
        const context = await browser.newContext({
          viewport: { width, height: Math.round((width * 9) / 16) },
          locale: p.path === './' ? 'zh-CN' : 'en-US',
          baseURL: 'http://localhost:5173/AIFlavor/',
        });
        const page = await context.newPage();
        await page.goto(p.path);
        await page.getByRole('button', { name: p.sample }).click();
        await page.getByRole('button', { name: p.go }).click();
        await expect(page.locator('#result')).toHaveAttribute('data-state', 'done');

        const box = async (sel: string) => {
          const b = await page.locator(sel).boundingBox();
          if (!b) throw new Error(`no box for ${sel}`);
          return b;
        };
        const rail = await box('.panel-input');
        const pane = await box('#result');
        const text = await box('.output-wrap');
        const meter = await box('.meter');

        // The rail grows with the window but stays a rail.
        expect(rail.width).toBeGreaterThanOrEqual(380);
        expect(rail.width).toBeLessThanOrEqual(600);
        // The tinted pane runs to the right edge.
        expect(Math.round(pane.x + pane.width)).toBe(width);
        // The text has a readable measure and sits in the middle of the pane.
        expect(text.width).toBeLessThanOrEqual(860);
        expect(text.width).toBeGreaterThanOrEqual(600);
        const left = text.x - pane.x;
        const right = pane.x + pane.width - (text.x + text.width);
        expect(Math.abs(left - right)).toBeLessThan(2);
        expect(Math.abs(meter.x - text.x)).toBeLessThan(1);
        await context.close();
      });
    }
  }
});
