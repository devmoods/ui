// Styles in the published CSS that only win because of the order of their
// rules (#181, #191). jsdom can not see this.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/error-styles');
});

const color = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => getComputedStyle(element).color);

// The box after the hidden input, when its transitions are done.
const switchLook = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate(async (input) => {
    const box = input.nextElementSibling!;
    await Promise.allSettled(
      box.getAnimations().map((animation) => animation.finished),
    );
    const css = getComputedStyle(box);
    return {
      border: css.borderTopColor,
      background: css.backgroundColor,
      outline: `${css.outlineStyle} ${css.outlineWidth} ${css.outlineColor}`,
    };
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

for (const prefix of ['', 'no-border-']) {
  test(`a Switch with an error shows it, on and off (${prefix || 'border'}) (#181)`, async ({
    page,
  }) => {
    for (const state of ['on', 'off']) {
      const valid = await switchLook(page, `${prefix}${state}`);
      const invalid = await switchLook(page, `${prefix}${state}-error`);
      expect(invalid.border).not.toBe(valid.border);
      expect(invalid.background).not.toBe(valid.background);
      expect(invalid.outline).toMatch(/^solid 1px /);
      expect(valid.outline).toMatch(/^none /);
      // The same error look, checked or not.
      expect(invalid).toEqual(await switchLook(page, `${prefix}on-error`));
    }
  });
}

test('a Label with an error has another color (#181)', async ({ page }) => {
  expect(await color(page, '#label-error')).not.toBe(
    await color(page, '#label'),
  );
});
