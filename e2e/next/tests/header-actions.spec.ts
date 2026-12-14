import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// A user menu with a long name in the header actions, on a phone. The menu
// button, the logo and the actions stay on one row in the header: the logo
// is cut first, then the actions. They do not wrap to a row the header has
// no room for.

async function boxes(page: Page) {
  const box = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())!;
  return {
    header: await box('.test-header'),
    // The first button in the header.
    menu: await box('.test-header button'),
    switch: await box('.test-header button[aria-pressed]'),
    user: await box('#user'),
    logo: await box('#logo'),
    // The box around the logo that cuts it.
    logoClip: await box('#logo >> xpath=..'),
  };
}

for (const width of [320, 390]) {
  test.describe(`${width}px wide`, () => {
    test.use({ viewport: { width, height: 700 } });

    test('the menu button, the logo and the actions stay on one row', async ({
      page,
    }) => {
      await page.goto('/header-actions');
      await waitForHydration(page);
      const { header, menu, switch: darkMode, user } = await boxes(page);
      const middle = (box: { y: number; height: number }) =>
        box.y + box.height / 2;

      // The menu button is in the header, not pushed up out of it.
      expect(menu.y).toBeGreaterThanOrEqual(header.y);
      expect(menu.y + menu.height).toBeLessThanOrEqual(
        header.y + header.height,
      );
      // The actions are on the row with the menu button.
      expect(Math.abs(middle(darkMode) - middle(menu))).toBeLessThan(2);
      expect(Math.abs(middle(user) - middle(menu))).toBeLessThan(2);
      // Left to right, nothing on top of the other.
      expect(menu.x + menu.width).toBeLessThanOrEqual(darkMode.x);
      expect(darkMode.x + darkMode.width).toBeLessThanOrEqual(user.x);
      // The name does not run off the screen.
      expect(user.x + user.width).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  });
}

test.describe('on a phone, actions that fit', () => {
  test.use({ viewport: { width: 390, height: 700 } });

  test('a logo that is too long is cut, and the actions keep their size', async ({
    page,
  }) => {
    await page.goto('/header-actions');
    await waitForHydration(page);
    // Short actions: the dark mode switch only.
    await page.locator('#user').evaluate((element) => {
      element.style.display = 'none';
    });
    const { menu, switch: darkMode, logo, logoClip } = await boxes(page);
    const natural = await page
      .locator('.test-header button[aria-pressed]')
      .evaluate((element) => element.scrollWidth);
    expect(darkMode.width).toBeGreaterThanOrEqual(natural);
    expect(logo.x).toBeGreaterThanOrEqual(menu.x + menu.width);
    expect(logo.width).toBeGreaterThan(logoClip.width);
    expect(logoClip.x + logoClip.width).toBeLessThanOrEqual(darkMode.x);
  });
});
