import { expect, test, type Locator } from '@playwright/test';

import { expectCleanHydration } from './helpers';
test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/content-layout');
});
const background = (item: Locator) =>
  item.evaluate((e) => getComputedStyle(e).backgroundColor);
test('bars remain visible in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const track = page.getByRole('progressbar');
  const chart = page.getByRole('img', { name: 'Days' });
  expect
    .soft(await background(track.locator('div')))
    .not.toBe(await background(track));
  const canvas = await background(page.locator('body'));
  const bars = chart.locator('div[aria-hidden] > div');
  await expect(bars).toHaveCount(3);
  for (const bar of await bars.all()) {
    expect(await background(bar)).not.toBe(canvas);
  }
});
