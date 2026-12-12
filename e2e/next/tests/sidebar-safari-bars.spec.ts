import { expect, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari 26 colors its bars at the top and bottom of the screen from a
// fixed element at that edge, 4px in. While the phone menu is open, two
// bars that paint nothing give it the dimmed colors. Safari looks again
// only when a fixed element is added or removed, so the bars use display,
// and are removed when the menu has slid out.
test.use({ viewport: { width: 390, height: 844 } });

test('the open phone menu has bars for iOS Safari at the screen edges', async ({
  page,
}) => {
  await page.goto('/responsive');
  await waitForHydration(page);
  const bars = page.locator('div[aria-hidden="true"][data-open]');
  await expect(bars).toHaveCount(2);
  const display = () =>
    bars.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).display),
    );
  expect(await display()).toEqual(['none', 'none']);

  await page.getByRole('button', { name: 'Menu' }).first().click();
  expect(await display()).toEqual(['block', 'block']);
  const [top, bottom] = await bars.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        // The background is clipped to the content box, so it paints
        // nothing when that is empty.
        backgroundClip: style.backgroundClip,
        contentHeight:
          rect.height -
          parseFloat(style.paddingTop) -
          parseFloat(style.paddingBottom),
      };
    }),
  );
  // Full width, over the point 4px in, and taller than 10px.
  expect(top).toEqual({
    top: -8,
    bottom: 16,
    width: 390,
    backgroundClip: 'content-box',
    contentHeight: 0,
  });
  expect(bottom).toEqual({
    top: 844 - 16,
    bottom: 844 + 8,
    width: 390,
    backgroundClip: 'content-box',
    contentHeight: 0,
  });

  // Kept while the menu slides out, then removed.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0);
  expect(await display()).toEqual(['block', 'block']);
  await expect.poll(display).toEqual(['none', 'none']);
});
