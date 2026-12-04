// Styles in the published CSS that only win because of the order of their
// rules (#181, #191). jsdom can not see this.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/error-styles');
});

const color = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => getComputedStyle(element).color);

// The box after the hidden input. Waits for the border transition.
const switchBorder = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate(async (input) => {
    const box = input.nextElementSibling!;
    await Promise.allSettled(
      box.getAnimations().map((animation) => animation.finished),
    );
    return getComputedStyle(box).borderTopColor;
  });

test('a day from the next month in the range has the range text color (#191)', async ({
  page,
}) => {
  const outside = 'button[data-outside="true"][data-in-range="true"]';
  const inside = 'button[data-in-range="true"]:not([data-outside])';
  await expect(page.locator(outside).first()).toBeVisible();

  expect(await color(page, `${outside} >> nth=0`)).toBe(
    await color(page, `${inside} >> nth=0`),
  );
});

test('a checked Switch with an error has the error border (#181)', async ({
  page,
}) => {
  const valid = await switchBorder(page, 'switch');
  const invalid = await switchBorder(page, 'switch-error');

  expect(invalid).not.toBe(valid);
  expect(invalid).toBe(await switchBorder(page, 'switch-error-off'));
});

test('a Label with an error has another color (#181)', async ({ page }) => {
  expect(await color(page, '#label-error')).not.toBe(
    await color(page, '#label'),
  );
});
