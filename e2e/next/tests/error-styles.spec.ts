// Styles in the published CSS that only win because of the order of their
// rules (#181, #191). jsdom can not see this.
import { expect, type Locator, test, type Page } from '@playwright/test';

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

// A toggle group hides the radio circle, so the option shows checked and error
// states. Waits for CSS transitions to finish before reading computed styles.
const optionLook = (page: Page, id: string) =>
  page.locator(`#${id} label`).evaluateAll(async (labels) => {
    await Promise.allSettled(
      labels.flatMap((label) =>
        label.getAnimations().map((animation) => animation.finished),
      ),
    );
    return labels.map((label) => {
      const css = getComputedStyle(label);
      return {
        shadow: css.boxShadow,
        background: css.backgroundColor,
        backgroundImage: css.backgroundImage,
      };
    });
  });

for (const prefix of ['', 'no-border-']) {
  test(`a toggle group Radio with an error shows it (${prefix || 'border'})`, async ({
    page,
  }) => {
    const [checked, unchecked] = await optionLook(page, `${prefix}toggle`);
    const [checkedError, uncheckedError] = await optionLook(
      page,
      `${prefix}toggle-error`,
    );

    // Checked uses a tinted fill and inset stroke, not a bottom-border gradient.
    expect(checked.background).not.toBe(unchecked.background);
    expect(checked.shadow).not.toBe('none');
    expect(unchecked.shadow).toBe('none');
    expect(checked.backgroundImage).toBe('none');
    expect(checkedError.shadow).not.toBe(checked.shadow);
    expect(uncheckedError.shadow).not.toBe(unchecked.shadow);
    expect(uncheckedError.background).not.toBe(unchecked.background);
    // Checked stays different from not checked.
    expect(checkedError.background).not.toBe(uncheckedError.background);
  });
}

test.describe('forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });

  test('a checked toggle group option stays distinct in forced colors', async ({
    page,
  }) => {
    const [checked, unchecked] = await optionLook(page, 'toggle');

    expect(checked.background).not.toBe(unchecked.background);
  });
});

// A Select and a Picker: the field itself, not the box after an input.
const fieldLooks = (page: Page, id: string) =>
  page
    .locator(`#${id}`)
    .locator('select, button[aria-haspopup]')
    .evaluateAll((fields) =>
      fields.map((field) => getComputedStyle(field).backgroundColor),
    );

for (const prefix of ['', 'no-border-']) {
  test(`a Select and a Picker with an error show it (${prefix || 'border'})`, async ({
    page,
  }) => {
    const valid = await fieldLooks(page, `${prefix}fields`);
    const invalid = await fieldLooks(page, `${prefix}fields-error`);

    expect(valid).toHaveLength(2);
    expect(invalid).toHaveLength(2);
    // With no border width, only the background can show the error.
    expect(invalid[0]).not.toBe(valid[0]);
    expect(invalid[1]).not.toBe(valid[1]);
  });
}

// The border and background of a field, after its transitions.
const look = (field: Locator) =>
  field.evaluate(async (element) => {
    await Promise.allSettled(
      element.getAnimations().map((animation) => animation.finished),
    );
    const css = getComputedStyle(element);
    return { border: css.borderTopColor, background: css.backgroundColor };
  });

for (const prefix of ['', 'no-border-']) {
  test(`a Select, a Picker and an OtpInput keep the error look while in use (${prefix || 'border'})`, async ({
    page,
  }) => {
    const fields = page.locator(`#${prefix}fields-error`);
    const select = fields.getByRole('combobox', { name: 'Select, invalid' });
    const picker = fields.getByRole('combobox', { name: 'Picker, invalid' });
    const code = fields.getByRole('textbox', { name: 'Code, invalid' });
    // The first box, before the input.
    const slot = code.locator('xpath=../div[@aria-hidden]/div[1]');

    const selectError = await look(select);
    const pickerError = await look(picker);
    const slotError = await look(slot);

    await select.focus();

    expect(await look(select)).toEqual(selectError);

    await picker.click();

    await expect(picker).toHaveAttribute('aria-expanded', 'true');
    expect(await look(picker)).toEqual(pickerError);

    await page.keyboard.press('Escape');

    await code.focus();

    await expect(slot).toHaveAttribute('data-active');
    expect(await look(slot)).toEqual(slotError);
  });
}

test('a Label with an error has another color (#181)', async ({ page }) => {
  expect(await color(page, '#label-error')).not.toBe(
    await color(page, '#label'),
  );
});

test('a NumberInput with unreadable text shows error styling on blur', async ({
  page,
}) => {
  const containerBg = (id: string) =>
    page
      .locator(`#${id}`)
      .evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor);
  const validBg = await containerBg('number-valid');
  const invalid = page.locator('#number-invalid');
  await invalid.fill('12abc');
  await invalid.blur();

  await expect(invalid).toHaveAttribute('aria-invalid', 'true');

  const invalidBg = await containerBg('number-invalid');

  expect(invalidBg).not.toBe(validBg);
});

test('NotificationBadge dot uses its default, explicit, and isolated offsets', async ({
  page,
}) => {
  const dotOffset = (id: string) =>
    page.locator(`#${id} > [data-dot="true"]`).evaluate((el) => {
      const css = getComputedStyle(el);
      return { top: css.top, right: css.right };
    });

  expect(await dotOffset('dot-default')).toEqual({ top: '4px', right: '2px' });
  expect(await dotOffset('dot-explicit')).toEqual({ top: '6px', right: '6px' });
  expect(await dotOffset('dot-nested')).toEqual({ top: '4px', right: '2px' });
});

test('an EmptyState in a small LoadError keeps its own look', async ({
  page,
}) => {
  // The icon, the title and the actions.
  const partLooks = (id: string) =>
    page.locator(`#${id}`).evaluate((root) =>
      [...root.children]
        .filter((child) => !child.id)
        .map((child) => {
          const css = getComputedStyle(child);
          return {
            color: css.color,
            background: css.backgroundColor,
            fontSize: css.fontSize,
            lineHeight: css.lineHeight,
            margin: css.margin,
            iconSize: child.ariaHidden ? `${css.width} ${css.height}` : null,
          };
        }),
    );
  const empty = await partLooks('empty');
  const error = await partLooks('load-error');

  expect(empty).toHaveLength(3);
  expect(await partLooks('empty-in-error')).toEqual(empty);

  // The LoadError around it has another look in each part.
  expect(error).toHaveLength(3);

  for (const [index, part] of error.entries()) {
    expect(part).not.toEqual(empty[index]);
  }
});
