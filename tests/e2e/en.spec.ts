import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console';
import { kept, reading, spoonAndPeek } from './reading';

test.use({ locale: 'en-US' });

failOnConsoleErrors(test);

test('the English page has its own copy and controls', async ({ page }) => {
  await page.goto('en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('AI Flavoring');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI Flavoring');
  await expect(page.getByLabel('What you wrote')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'A spoonful' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'The whole packet' })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Season it' })).toBeInViewport();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.getByText('No AI runs in this tool.')).toBeVisible();
  await expect(page.locator('#en-hint')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('undefined');
  // Nothing Chinese leaks onto the page apart from the link back.
  const text = ((await page.locator('.page').textContent()) ?? '').replace('中文', '');
  expect(text).not.toMatch(/\p{Script=Han}/u);
});

test('a sample goes all the way through in English', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('en/');

  await page.getByRole('button', { name: 'sick-day email' }).click();
  await expect(page.getByLabel('What you wrote')).toHaveValue(/^Hi Dana,/);
  await page.getByRole('radio', { name: 'The whole packet' }).check();
  await page.getByRole('button', { name: 'Season it' }).click();

  const result = page.locator('#result');
  await expect(result).toBeVisible();
  await expect(page.locator('#meter-num')).toHaveText(/^\d{1,2}\.\d$/);
  await expect(page.locator('#meter-orig')).toHaveText(/^Before \d{1,2}\.\d%$/);
  // The number counts up; the screen-reader line has the final reading straight away.
  const final = (await page.locator('#meter-sr').textContent())?.match(/[\d.]+(?=%)/)?.[0] ?? '';
  await expect(page.locator('#meter-num')).toHaveText(final);
  const reading = Number(final);
  const before = Number((await page.locator('#meter-orig').textContent())?.match(/[\d.]+/)?.[0]);
  expect(reading).toBeGreaterThan(before + 30);
  const output = page.locator('#output');
  const source = (await page.getByLabel('What you wrote').inputValue()).length;
  expect((await output.textContent())?.length ?? 0).toBeGreaterThan(source * 1.3);
  await expect(result).not.toContainText('undefined');
  await expect(result).not.toContainText('NaN');

  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.locator('#status')).toHaveText('Copied. Go paste it somewhere.');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Dana');
  expect(copied).toContain('Priya');

  const shareButton = page.getByRole('button', { name: 'Make an image' });
  await shareButton.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#share-tip')).toHaveText(/Press and hold/);
  const size = await page
    .locator('#share-img')
    .evaluate((el: HTMLImageElement) =>
      el.decode().then(() => [el.naturalWidth, el.naturalHeight]),
    );
  expect(size).toEqual([1080, 1440]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(shareButton).toBeFocused();
});

test('Another spoonful seasons the result again until it is too salty; Try again starts over', async ({
  page,
}) => {
  await page.goto('en/');
  await page.getByRole('button', { name: 'sick-day email' }).click();
  await page.getByRole('radio', { name: 'A pinch' }).check();
  await page.getByRole('button', { name: 'Season it' }).click();
  const output = page.locator('#output');
  const spoon = page.getByRole('button', { name: 'Another spoonful' });
  const status = page.locator('#status');
  await expect(output).not.toBeEmpty();
  await expect(spoon).toBeInViewport();

  const first = (await output.textContent()) ?? '';
  let before = first;
  let was = await reading(page);
  for (let k = 1; k <= 3; k++) {
    await expect(spoon).toBeEnabled();
    // The number counts up from the last reading, not from zero.
    expect(await spoonAndPeek(page)).toBeCloseTo(was, 1);
    await expect(output).not.toHaveText(before);
    const now = await reading(page);
    expect(now).toBeGreaterThan(was);
    const after = (await output.textContent()) ?? '';
    expect(kept(before, after, /[a-z']+/g)).toBeGreaterThan(0.9);
    [before, was] = [after, now];
  }
  await expect(spoon).toBeDisabled();
  await expect(status).toHaveText("Any more and it's all you'll taste.");

  // Try again goes back to what was written, at the same dose, in another style.
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(output).not.toHaveText(before);
  await expect(output).not.toHaveText(first);
  await expect(output).toContainText('Dana');
  await expect(page.getByRole('radio', { name: 'A pinch' })).toBeChecked();
  await expect(spoon).toBeEnabled();
  await expect(status).toBeEmpty();
});

test('a pinch stays polite, the whole packet does not', async ({ page }) => {
  await page.goto('en/');
  await page.getByRole('button', { name: 'a social post' }).click();
  await page.getByRole('radio', { name: 'A pinch' }).check();
  await page.getByRole('button', { name: 'Season it' }).click();
  const output = page.locator('#output');
  await expect(output).not.toBeEmpty();
  const pinch = (await output.textContent()) ?? '';
  await expect(output).not.toContainText('**');
  await page.getByRole('radio', { name: 'The whole packet' }).check();
  await expect(output).not.toHaveText(pinch);
  expect((await output.textContent())?.length ?? 0).toBeGreaterThan(pinch.length * 1.3);
});

test('Chinese text on the English page gets a note', async ({ page }) => {
  await page.goto('en/');
  await page.getByLabel('What you wrote').fill('我觉得这件事很重要。');
  await page.getByRole('button', { name: 'Season it' }).click();
  await expect(page.locator('#notice')).toHaveText(/only seasons English/);
});

test('the language link goes to the Chinese page', async ({ page }) => {
  await page.goto('en/');
  await page.getByRole('link', { name: '中文' }).click();
  await expect(page).toHaveURL(/\/AIFlavor\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
});
