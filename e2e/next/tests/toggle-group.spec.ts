import { expect, type Locator, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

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

function renderedContrast(label: Locator) {
  return label.evaluate(async (node) => {
    await Promise.allSettled(
      node.getAnimations().map((animation) => animation.finished),
    );
    const context = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    })!;
    const paint = (...layers: string[]) => {
      context.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const style = getComputedStyle(node);
    const background = paint('white', style.backgroundColor);
    const text = paint('white', style.backgroundColor, style.color);
    return { text, background };
  });
}

test('long and unbroken toggleGroup options wrap inside 390px without overflow or clipping', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expectCleanHydration(page, '/toggle-group');

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

  expect(overflow).toBe(0);

  for (const id of ['long-words', 'unbroken-word']) {
    const metrics = await page.locator(`#${id}`).evaluate((group) => {
      const groupRect = group.getBoundingClientRect();
      const groupStyle = getComputedStyle(group);
      const label = group.querySelector('label')!;
      const labelRect = label.getBoundingClientRect();
      const content = label.querySelector('span:last-child')!;
      return {
        groupOverflow: groupStyle.overflow,
        groupRight: Math.round(groupRect.right),
        labelLeft: Math.round(labelRect.left),
        labelRight: Math.round(labelRect.right),
        groupLeft: Math.round(groupRect.left),
        contentScrollWidth: Math.round(content.scrollWidth),
        contentClientWidth: Math.round(content.clientWidth),
      };
    });

    // Outer focus ring stays visible (no overflow clipping on the group).
    expect(metrics.groupOverflow).toBe('visible');
    // Option stays inside the group and fits its full text without clipping.
    expect(metrics.labelLeft).toBeGreaterThanOrEqual(metrics.groupLeft);
    expect(metrics.labelRight).toBeLessThanOrEqual(metrics.groupRight);
    expect(metrics.contentScrollWidth).toBeLessThanOrEqual(
      metrics.contentClientWidth + 1,
    );
  }
});

// Automatic dark mode of the light Game Boy theme (without a paired override):
// holding the pointer down on a checked option must keep text contrast >= 4.5:1
// after the 100ms transition settles.
test('pressing a checked toggleGroup option keeps >= 4.5:1 contrast in Game Boy automatic dark', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expectCleanHydration(page, '/toggle-group');

  const checkedLabel = page.locator('#gameboy-auto-dark label').first();
  const box = (await checkedLabel.boundingBox())!;

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  try {
    const { text, background } = await renderedContrast(checkedLabel);

    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  } finally {
    await page.mouse.up();
  }
});
