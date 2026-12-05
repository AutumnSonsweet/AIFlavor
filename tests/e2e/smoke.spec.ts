import { devices, expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console';
import { kept, reading, spoonAndPeek } from './reading';

failOnConsoleErrors(test);

test('first screen has the input, the dose switch and the button', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle(/AI 味精/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI 味精');
  await expect(page.getByLabel('你写的')).toBeVisible();
  await expect(page.getByRole('radio', { name: '适量' })).toBeChecked();
  await expect(page.getByRole('button', { name: '加味精' })).toBeInViewport();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.getByText('本工具运行时不调用任何 AI。')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('undefined');
});

test('empty input gets a nudge instead of a result', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '加味精' }).click();
  await expect(page.locator('#hint')).toHaveText('先写点什么，或者点一个示例。');
  await expect(page.locator('#result')).toBeHidden();
});

test('a sample goes all the way through: flavor, copy, share', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');

  await page.getByRole('button', { name: '请假条' }).click();
  await expect(page.getByLabel('你写的')).toHaveValue(/王老师/);
  // Before anything is added, the meter reads the text as it is.
  await expect(page.locator('#result')).toHaveAttribute('data-state', 'raw');
  await expect(page.locator('#meter-orig')).toHaveText('原料');
  await expect(page.locator('#meter-num')).toHaveText(/^\d{1,2}\.\d$/);
  await page.getByRole('radio', { name: '一整包' }).check();
  await page.getByRole('button', { name: '加味精' }).click();

  const result = page.locator('#result');
  await expect(result).toBeVisible();
  await expect(page.locator('#meter-num')).toHaveText(/^\d{1,2}\.\d$/);
  await expect(page.locator('#meter-orig')).toHaveText(/^原文 \d{1,2}\.\d%$/);
  // The number counts up; the screen-reader line has the final reading straight away.
  const final = (await page.locator('#meter-sr').textContent())?.match(/[\d.]+(?=%)/)?.[0] ?? '';
  await expect(page.locator('#meter-num')).toHaveText(final);
  const reading = Number(final);
  const before = Number((await page.locator('#meter-orig').textContent())?.match(/[\d.]+/)?.[0]);
  expect(reading).toBeGreaterThan(before + 30);
  const output = page.locator('#output');
  const source = (await page.getByLabel('你写的').inputValue()).length;
  expect((await output.textContent())?.length ?? 0).toBeGreaterThan(source * 1.3);
  await expect(result).not.toContainText('undefined');
  await expect(result).not.toContainText('NaN');
  // The nutrition table: AI content first, then the text itself, then what was added.
  const table = page.getByRole('table', { name: '营养成分表' });
  await expect(table).toBeVisible();
  await expect(table.locator('tbody th').nth(0)).toHaveText('AI 浓度');
  await expect(table.locator('tbody td').nth(0)).toHaveText(`${final}%`);
  await expect(table.locator('tbody th').nth(1)).toHaveText('原文含量');
  expect(await table.locator('tbody tr').count()).toBeGreaterThan(2);

  await page.getByRole('button', { name: '复制' }).click();
  await expect(page.locator('#status')).toHaveText('复制好了，去粘贴吧。');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.length).toBeGreaterThan(source * 1.3);
  expect(copied).toContain('林小满');

  const shareButton = page.getByRole('button', { name: '生成对比图' });
  await shareButton.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#share-tip')).toHaveText(/长按图片保存/);
  await expect(page.getByRole('button', { name: '下载' })).toBeHidden();
  const img = page.locator('#share-img');
  await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/);
  const size = await img.evaluate((el: HTMLImageElement) =>
    el.decode().then(() => [el.naturalWidth, el.naturalHeight]),
  );
  expect(size).toEqual([1080, 1440]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(shareButton).toBeFocused();
});

test.describe('on a desktop', () => {
  test.use({
    userAgent: devices['Desktop Chrome'].userAgent,
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });

  test('the share image comes with a download button and no saving tip', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: '请假条' }).click();
    await page.getByRole('button', { name: '加味精' }).click();
    await page.getByRole('button', { name: '生成对比图' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('#share-img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(dialog.getByRole('button', { name: '下载' })).toBeVisible();
    await expect(page.locator('#share-tip')).toBeHidden();
    await expect(dialog).not.toContainText('另存为');
  });
});

test('再来一勺 seasons the result again until it is too salty; 重试 starts over', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: '请假条' }).click();
  await page.getByRole('button', { name: '加味精' }).click();
  const output = page.locator('#output');
  const spoon = page.getByRole('button', { name: '再来一勺' });
  const status = page.locator('#status');
  await expect(output).not.toBeEmpty();
  // A long result keeps its buttons in reach, below the meter.
  await expect(spoon).toBeInViewport();
  const meter = await page.locator('.meter').boundingBox();
  const bar = await page.locator('.actions').boundingBox();
  expect((meter?.y ?? 0) + (meter?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);

  const first = (await output.textContent()) ?? '';
  let before = first;
  let was = await reading(page);
  for (let k = 1; k <= 3; k++) {
    await expect(spoon).toBeEnabled();
    // The number counts up from the last reading, not from zero.
    expect(await spoonAndPeek(page)).toBeCloseTo(was, 1);
    await expect(output).not.toHaveText(before);
    const now = await reading(page);
    // From 99.5 up a spoonful may only hold the reading: there is 0.4 left to go.
    if (was < 99.5) expect(now).toBeGreaterThan(was);
    else expect(now).toBeGreaterThanOrEqual(was);
    const after = (await output.textContent()) ?? '';
    expect(kept(before, after, /\p{Script=Han}/gu)).toBeGreaterThan(0.9);
    [before, was] = [after, now];
  }
  await expect(spoon).toBeDisabled();
  await expect(status).toHaveText('再加就齁了。');

  // 重试 goes back to what was written, at the same dose, in another style.
  await page.getByRole('button', { name: '重试' }).click();
  await expect(output).not.toHaveText(before);
  await expect(output).not.toHaveText(first);
  await expect(output).toContainText('王老师');
  await expect(page.getByRole('radio', { name: '适量' })).toBeChecked();
  await expect(spoon).toBeEnabled();
  await expect(status).toBeEmpty();
});

test('changing the dose after a result re-runs it', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '朋友圈' }).click();
  await page.getByRole('radio', { name: '少许' }).check();
  await page.getByRole('button', { name: '加味精' }).click();
  const output = page.locator('#output');
  await expect(output).not.toBeEmpty();
  const light = (await output.textContent()) ?? '';
  await page.getByRole('radio', { name: '适量' }).check();
  await expect(output).not.toHaveText(light);
  expect((await output.textContent())?.length ?? 0).toBeGreaterThan(light.length);
});

test('long input is cut at 5000 characters with a note', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('你写的').fill('我觉得这件事很重要。'.repeat(520));
  await expect(page.locator('#count')).toHaveText('5200 / 5000');
  await page.getByRole('button', { name: '加味精' }).click();
  await expect(page.locator('#notice')).toHaveText('太长了，只腌了前 5000 字。');
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the number shows up at its final value right away', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: '检讨书' }).click();
    const shown = await page.evaluate(() => {
      document.getElementById('go')?.click();
      return document.getElementById('meter-num')?.textContent;
    });
    expect(shown).not.toBe('0.0');
    expect(shown).toMatch(/^\d{1,2}\.\d$/);
  });
});

test.describe('in dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('uses the dark palette', async ({ page }) => {
    await page.goto('./');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(22, 21, 20)');
    await page.getByRole('button', { name: '情书' }).click();
    await page.getByRole('button', { name: '加味精' }).click();
    await expect(page.locator('#meter-num')).toHaveText(/^\d{1,2}\.\d$/);
  });
});
