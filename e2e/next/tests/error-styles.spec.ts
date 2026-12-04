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
const boxLook = (page: Page, id: string) =>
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

// The contrast of a day's text on its own background. Colors go through a
// canvas, as Chromium can give `color-mix()` results as `color(srgb …)`.
const dayContrast = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => {
    const context = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    })!;
    const luminance = (cssColor: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = cssColor;
      context.fillRect(0, 0, 1, 1);
      const channels = [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      const [r, g, b] = channels.map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const css = getComputedStyle(element);
    const [a, b] = [luminance(css.color), luminance(css.backgroundColor)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

const rangeDays = {
  'a day in the range':
    'button[data-in-range="true"]:not([data-outside], [data-range-start])',
  'a day from the next month in the range (#191)':
    'button[data-in-range="true"][data-outside="true"]',
  'the first day of the range': 'button[data-range-start="true"]',
};

for (const [name, selector] of Object.entries(rangeDays)) {
  test(`${name} has readable text`, async ({ page }) => {
    const day = page.locator(selector).first();
    await expect(day).toBeVisible();
    expect(
      await dayContrast(page, `${selector} >> nth=0`),
    ).toBeGreaterThanOrEqual(4.5);
  });
}

for (const prefix of ['', 'no-border-']) {
  test(`a Switch with an error shows it, on and off (${prefix || 'border'}) (#181)`, async ({
    page,
  }) => {
    for (const state of ['on', 'off']) {
      const valid = await boxLook(page, `${prefix}${state}`);
      const invalid = await boxLook(page, `${prefix}${state}-error`);
      expect(invalid.border).not.toBe(valid.border);
      expect(invalid.background).not.toBe(valid.background);
      expect(invalid.outline).toMatch(/^solid 1px /);
      expect(valid.outline).toMatch(/^none /);
      // The same error look, checked or not.
      expect(invalid).toEqual(await boxLook(page, `${prefix}on-error`));
    }
  });
}

for (const prefix of ['', 'no-border-']) {
  test(`a Checkbox and a Radio with an error show it (${prefix || 'border'})`, async ({
    page,
  }) => {
    for (const name of ['checkbox', 'radio']) {
      const valid = await boxLook(page, `${prefix}${name}`);
      const invalid = await boxLook(page, `${prefix}${name}-error`);
      expect(invalid.background).not.toBe(valid.background);
      expect(invalid.outline).toMatch(/^solid 1px /);
      expect(valid.outline).toMatch(/^none /);
    }
    // A checked box keeps its color, and shows the error with the outline.
    const checked = await boxLook(page, `${prefix}checkbox-on-error`);
    expect(checked.outline).toMatch(/^solid 1px /);
  });
}

test('a Label with an error has another color (#181)', async ({ page }) => {
  expect(await color(page, '#label-error')).not.toBe(
    await color(page, '#label'),
  );
});
