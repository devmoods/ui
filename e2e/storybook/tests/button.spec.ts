import { expect, type Locator, type Page, test } from '@playwright/test';

import { storybookTheme } from './helpers';

// Paints a CSS color, also color-mix() and oklch(), to sRGB. A see-through
// color is painted over the page surface, as it is seen.
function rgb(page: Page, color: string) {
  return page.evaluate((value) => {
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = getComputedStyle(
      document.documentElement,
    ).getPropertyValue('--colors-surface');
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, color);
}

function luminance(color: number[]) {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const css = (element: Locator, property: string) =>
  element.evaluate(
    (node, name) => getComputedStyle(node).getPropertyValue(name),
    property,
  );

// Clay draws fields with a shadow, and its field border is transparent.
for (const theme of ['default', 'clay']) {
  test(`a neutral outlined button has a visible border and spinner in ${theme}`, async ({
    page,
  }) => {
    await storybookTheme(theme, 'light')(page);
    await page.goto('/components/Button');
    // The radios of the controls are hidden under their labels.
    const pick = async (name: string) => {
      await page.getByText(name, { exact: true }).first().click();
      await expect(
        page.getByRole('radio', { name, exact: true }).first(),
      ).toBeChecked();
    };
    await pick('Outlined');
    await pick('Neutral');
    const button = page.getByRole('button', { name: 'New invoice' }).first();
    const surface = await rgb(
      page,
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue(
          '--colors-surface',
        ),
      ),
    );

    const border = await rgb(page, await css(button, 'border-top-color'));
    expect(contrast(border, surface)).toBeGreaterThanOrEqual(1.5);

    await pick('Pending');
    const spinner = button.getByRole('progressbar', { includeHidden: true });
    await expect(spinner).toBeAttached();
    const stroke = await rgb(page, await css(spinner, 'color'));
    expect(contrast(stroke, surface)).toBeGreaterThanOrEqual(4.5);
    await expect(button).toHaveCSS('opacity', '0.95');
    await expect(button).toHaveCSS('cursor', 'default');

    await pick('Disabled');
    await expect(button).toHaveCSS('opacity', '0.5');
    await expect(button).toHaveCSS('cursor', 'default');
  });
}
