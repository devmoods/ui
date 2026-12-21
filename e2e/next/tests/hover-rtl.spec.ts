// Hover and right-to-left styles. jsdom can not see them.
import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/hover-rtl');
});

test('an open Accordion row only highlights its header on hover', async ({
  page,
}) => {
  const header = page.getByRole('button', { name: 'Shipping' });
  const text = page.getByText('Ships in two days.');
  // The background behind a point, from the element there up.
  const backgroundAt = (target: typeof text) =>
    target.evaluate((element) => {
      for (let at: Element | null = element; at; at = at.parentElement) {
        const color = getComputedStyle(at).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') {
          return color;
        }
      }
      return '';
    });
  const plain = await backgroundAt(text);

  await text.hover();

  expect(await backgroundAt(text)).toBe(plain);

  await header.hover();

  await expect.poll(() => backgroundAt(header)).not.toBe(plain);
});

// The colors at the start and end of the track, from a screenshot.
async function trackEnds(page: Page, name: string) {
  const slider = page.getByRole('slider', { name });
  const box = (await slider.boundingBox())!;
  const png = await page.screenshot({ clip: box });
  return page.evaluate(
    async ({ data, width, height }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const scale = image.width / width;
      const y = Math.round((height / 2) * scale);
      // Past the round ends of the track, and away from the thumb.
      const at = (x: number) =>
        [...context.getImageData(Math.round(x * scale), y, 1, 1).data]
          .slice(0, 3)
          .join(',');
      return { left: at(8), right: at(width - 8) };
    },
    { data: png.toString('base64'), width: box.width, height: box.height },
  );
}

test('a Slider fills its track from the right in a right-to-left page', async ({
  page,
}) => {
  const ltr = await trackEnds(page, 'Left to right');
  const rtl = await trackEnds(page, 'Right to left');

  // At 25%, the filled part is at the start: left, or right in RTL.
  expect(ltr.left).not.toBe(ltr.right);
  expect(rtl.right).toBe(ltr.left);
  expect(rtl.left).toBe(ltr.right);
});
