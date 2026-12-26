import { expect, type Locator, test } from '@playwright/test';

import { storybookTheme } from './helpers';

// The colors of a button as seen in sRGB, also from color-mix() and
// oklch(): its border, its text and spinner, and what is behind it (the
// background of the nearest parent that has one, up to <html>). See-through colors are
// painted over what is behind them.
function seen(button: Locator) {
  return button.evaluate(async (node) => {
    // Even with reduced motion the border can still be transitioning
    // from transparent when the variant changes.
    await Promise.allSettled(
      node.getAnimations().map((animation) => animation.finished),
    );

    const context = document.createElement('canvas').getContext('2d')!;
    const paint = (...layers: string[]) => {
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    // The page background is on <html>. Without one, the page is white.
    let parent = node.parentElement;
    let behind = 'white';

    while (parent) {
      const color = getComputedStyle(parent).backgroundColor;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const opaque = context.getImageData(0, 0, 1, 1).data[3] > 0;
      if (opaque) {
        behind = color;
        break;
      }
      parent = parent.parentElement;
    }
    const style = getComputedStyle(node);
    const spinner = node.querySelector('[role="progressbar"]');
    return {
      behind: paint('white', behind),
      border: paint('white', behind, style.borderTopColor),
      text: paint('white', behind, style.color),
      spinner: spinner
        ? paint('white', behind, getComputedStyle(spinner).color)
        : null,
    };
  });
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

// Clay draws fields with a shadow, and its field border is transparent.
for (const theme of ['default', 'clay']) {
  test(`a neutral outlined button has a visible border and spinner in ${theme}`, async ({
    page,
    isMobile,
  }) => {
    await storybookTheme(theme, 'light')(page);
    await page.goto('/components/Button');
    // The radios of the controls are hidden under their labels.
    const pick = async (name: string) => {
      const radio = page.getByRole('radio', { name, exact: true }).first();
      await radio.locator('xpath=ancestor::label[1]').click();

      await expect(radio).toBeChecked();
    };
    await pick('Outlined');
    await pick('Neutral');
    const button = page.getByRole('button', { name: 'New invoice' }).first();

    const atRest = await seen(button);

    expect(contrast(atRest.border, atRest.behind)).toBeGreaterThanOrEqual(1.5);
    expect(contrast(atRest.text, atRest.behind)).toBeGreaterThanOrEqual(4.5);

    // On a dark header it takes the header's text color. The stage of
    // the story animates its colors, so the button goes in a plain bar.
    await button.evaluate((node) => {
      const bar = document.createElement('div');
      bar.id = 'dark-bar';
      bar.style.background = '#0b1d3a';
      bar.style.color = '#ffffff';
      node.before(bar);
      bar.append(node);
    });
    const onHeader = await seen(button);

    expect(onHeader.behind).toEqual([11, 29, 58]);
    expect(onHeader.text).toEqual([255, 255, 255]);
    expect(contrast(onHeader.border, onHeader.behind)).toBeGreaterThanOrEqual(
      1.5,
    );

    // The hover tint is of the header's white text too: white at 2% for
    // outlined and 4% for text buttons, in every theme.
    if (!isMobile) {
      await button.hover();

      await expect(button).toHaveCSS(
        'background-color',
        'color(srgb 1 1 1 / 0.02)',
      );

      await pick('Text');
      await button.hover();

      await expect(button).toHaveCSS(
        'background-color',
        'color(srgb 1 1 1 / 0.04)',
      );

      await pick('Outlined');
    }
    await button.evaluate((node) => {
      const bar = node.parentElement!;
      bar.before(node);
      bar.remove();
    });

    await pick('Pending');

    await expect(
      button.getByRole('progressbar', { includeHidden: true }),
    ).toBeAttached();

    const pending = await seen(button);

    expect(contrast(pending.spinner!, pending.behind)).toBeGreaterThanOrEqual(
      4.5,
    );
    await expect(button).toHaveCSS('opacity', '0.95');
    await expect(button).toHaveCSS('cursor', 'default');

    await pick('Disabled');

    await expect(button).toHaveCSS('opacity', '0.5');
    await expect(button).toHaveCSS('cursor', 'default');
  });
}
