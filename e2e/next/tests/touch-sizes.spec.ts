// What a finger can hit on a phone. jsdom has no layout.
import { expect, type Locator, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/touch-sizes');
  expect(
    await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
  ).toBe(true);
});

// A finger 21px from the middle, in each direction, still hits it. Like
// the tap target test in e2e/storybook/tests/touch.spec.ts.
const hitsAround = (target: Locator) =>
  target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const misses = [
      ['up', x, y - 21],
      ['down', x, y + 21],
      ['left', x - 21, y],
      ['right', x + 21, y],
    ].filter(([, px, py]) => {
      const hit = document.elementFromPoint(px as number, py as number);
      return !hit || !(element === hit || element.contains(hit));
    });
    return misses.map(([side]) => side);
  });

test('a Button with a responsive size has a 44px tap area', async ({
  page,
}) => {
  const button = page.getByRole('button', { name: 'Responsive' });
  // The phone size is small.
  expect((await button.boundingBox())!.height).toBeLessThan(44);
  expect(await hitsAround(button)).toEqual([]);
});

test('a Button of size m in a dense theme has a 44px tap area', async ({
  page,
}) => {
  const button = page.getByRole('button', { name: 'Dense' });
  expect((await button.boundingBox())!.height).toBeLessThan(44);
  expect(await hitsAround(button)).toEqual([]);
});

test('a plain ListGroupItem keeps a LinkOverlay in its row', async ({
  page,
}) => {
  const link = page.getByRole('link', { name: 'Order 1' });
  const row = link.locator('xpath=ancestor::li[1]');
  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // The next row and the title of the card are not part of the link.
  const isLink = (target: Locator) =>
    target.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width / 2, y + height / 2);
      return !!hit?.closest('a[href="#order-1"]');
    });
  expect(await isLink(row)).toBe(true);
  expect(await isLink(page.getByText('Order 2'))).toBe(false);
  expect(await isLink(page.getByRole('heading', { name: 'Orders' }))).toBe(
    false,
  );
});
