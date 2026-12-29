import { expect, type Locator, test } from '@playwright/test';

import { canaryThemes } from './helpers';

const scrollTop = (element: Locator) =>
  element.evaluate((el) => Math.round(el.scrollTop));

test('the button in the navigation story scrolls that page, and no other', async ({
  page,
}) => {
  await page.goto('/components/MobilePage');
  const stack = page.getByRole('region', { name: 'Trips' });
  const view = stack.locator('[data-dmk-navigation-view]');
  const others = page
    .locator('main section')
    .filter({ has: page.locator('> header') })
    .locator('..');
  const scrollDown = (element: Locator) =>
    element.evaluate((el) => el.scrollTo({ top: 60, behavior: 'instant' }));

  for (const other of await others.all()) {
    await scrollDown(other);
  }
  await scrollDown(view);
  const before = await others.evaluateAll((all) =>
    all.map((el) => el.scrollTop),
  );

  // So the test sees it if another page moves.
  expect(before.filter((top) => top > 0).length).toBeGreaterThan(1);
  expect(await scrollTop(view)).toBe(60);

  await stack.getByRole('button', { name: 'To the top' }).click();

  await expect.poll(() => scrollTop(view)).toBe(0);

  const after = await others.evaluateAll((all) =>
    all.map((el) =>
      el.matches('[data-dmk-navigation-view]') ? 60 : el.scrollTop,
    ),
  );

  expect(after).toEqual(before);
});

test('the Close cross looks as big as the Back arrow', async ({ page }) => {
  await page.goto('/components/MobilePage');
  // What is drawn, and not the box of the icon.
  const drawn = async (name: string) => {
    await page.getByText(name, { exact: true }).first().click();
    const button = page.locator('header').getByRole('button', { name });
    const box = await button.first().locator('path').boundingBox();
    return Math.max(box!.width, box!.height);
  };

  const arrow = await drawn('Back');
  const cross = await drawn('Close');

  expect(cross / arrow).toBeGreaterThan(0.75);
  expect(cross / arrow).toBeLessThan(1.1);
});

for (const theme of canaryThemes) {
  test(`the subtitle in the bar is readable over any content in ${theme.name}`, async ({
    page,
  }) => {
    await theme.use(page);
    await page.goto('/components/MobilePage');
    await page.getByLabel('Subtitle').check({ force: true });
    const subtitle = page.locator('header').getByText('12 places').first();

    await expect(subtitle).toBeAttached();

    // Paints the colors as the screen does, with black or white content
    // behind the bar.
    const ratios = await subtitle.evaluate((element) => {
      const bar = getComputedStyle(element.closest('header')!);
      const text = getComputedStyle(element).color;
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;

      const luminance = (colors: string[]) => {
        for (const color of colors) {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(
          (channel) => {
            const value = channel / 255;
            return value <= 0.04045
              ? value / 12.92
              : ((value + 0.055) / 1.055) ** 2.4;
          },
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };

      return ['black', 'white'].map((content) => {
        const background = luminance([content, bar.backgroundColor]);
        const front = luminance([content, bar.backgroundColor, text]);
        return (
          (Math.max(background, front) + 0.05) /
          (Math.min(background, front) + 0.05)
        );
      });
    });

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  });
}
