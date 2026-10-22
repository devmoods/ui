import { expect, test } from '@playwright/test';

import { expectCleanHydration, knownBug } from './helpers';

const allowFailedRequests = ['/missing.png'];

test('the images page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/images', { allowFailedRequests });
});

test('Image shows its fallback when it fails before hydration (#31)', async ({
  page,
}) => {
  knownBug(31);
  // Hold back the JavaScript, so the image fails before React is there.
  await page.route('**/_next/static/chunks/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await expectCleanHydration(page, '/images', { allowFailedRequests });
  const image = page.locator('#broken');
  await expect(image).toHaveAttribute('src', '/test.png');
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});
