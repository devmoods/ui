// The big title of ResponsiveMobileAppHeader on a narrow phone. jsdom has
// no layout.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 320, height: 640 },
  hasTouch: true,
  isMobile: true,
});

test('a title that wraps does not run into the page', async ({ page }) => {
  await expectCleanHydration(page, '/mobile-layout/long');
  const heading = page.locator('h1[aria-hidden]');
  const text = heading.locator('span');

  // It wraps: more than one line of 40px.
  expect((await text.boundingBox())!.height).toBeGreaterThan(60);

  // The lines fit in the heading. With line-height 1 the letters hang a
  // few pixels below the last line, also in a title of one line.
  const { scrollHeight, clientHeight } = await heading.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));

  expect(scrollHeight - clientHeight).toBeLessThan(8);

  // The page starts below the letters.
  const textBox = (await text.boundingBox())!;
  const first = (await page.locator('#first-line').boundingBox())!;

  expect(first.y).toBeGreaterThanOrEqual(textBox.y + textBox.height);
});
