// jsdom has no layout or ResizeObserver, so useElementSize.spec.tsx uses a
// mock. This checks the hook with the real observer, after server rendering.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('useElementSize follows a real element as it changes size', async ({
  page,
}) => {
  await expectCleanHydration(page, '/element-size');
  const content = page.locator('#content-size');
  const border = page.locator('#border-size');

  // 200x100 inside 10px padding and a 5px border.
  await expect(content).toHaveText('200x100');
  await expect(border).toHaveText('230x130');

  // Desktop Safari has 2 screen pixels for each CSS pixel, and WebKit has
  // no device-pixel-content-box, so this checks the hook's fallback there.
  const ratio = await page.evaluate(() => window.devicePixelRatio);

  await expect(page.locator('#pixel-size')).toHaveText(
    `${200 * ratio}x${100 * ratio}`,
  );

  await page.locator('#box').evaluate((box: HTMLElement) => {
    box.style.width = '150.5px';
  });

  await expect(content).toHaveText('150.5x100');
  await expect(border).toHaveText('180.5x130');

  // Hidden, the box measures 0 by 0, and gets its size back after.
  await page.locator('#box').evaluate((box: HTMLElement) => {
    box.style.display = 'none';
  });

  await expect(content).toHaveText('0x0');
  await expect(border).toHaveText('0x0');

  await page.locator('#box').evaluate((box: HTMLElement) => {
    box.style.display = '';
  });

  await expect(content).toHaveText('150.5x100');
  await expect(border).toHaveText('180.5x130');
});

test('useElementSize keeps width and height in vertical text', async ({
  page,
}) => {
  await expectCleanHydration(page, '/element-size');

  // 40x120 inside 10px padding, and no border.
  await expect(page.locator('#vertical-size')).toHaveText('60x140');
});

test('useElementSize measures again when the writing mode changes', async ({
  page,
}) => {
  // Turning the text keeps the inline and block size, so the browser does
  // not tell the observer. The page gives the box a key from the mode.
  await expectCleanHydration(page, '/element-size');
  const turning = page.locator('#turning-size');

  // 100 along the text and 50 across it, inside 10px padding.
  await expect(turning).toHaveText('120x70');

  await page.getByRole('button', { name: 'Turn the text' }).click();

  await expect(turning).toHaveText('70x120');

  await page.getByRole('button', { name: 'Turn the text' }).click();

  await expect(turning).toHaveText('120x70');
});

test('useElementSize measures a shape in a vertical svg', async ({ page }) => {
  // In vertical text, Chromium and WebKit give a shape's box sizes as
  // width and height, and Firefox along the text. The hook must give 80x40
  // in all of them.
  await expectCleanHydration(page, '/element-size');
  const ratio = await page.evaluate(() => window.devicePixelRatio);

  await expect(page.locator('#shape-size')).toHaveText('80x40');
  await expect(page.locator('#shape-pixel-size')).toHaveText(
    `${80 * ratio}x${40 * ratio}`,
  );
  await expect(page.locator('#svg-size')).toHaveText('120x60');
});
