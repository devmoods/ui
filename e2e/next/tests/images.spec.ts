import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const allowFailedRequests = ['/missing.png'];

test('the images page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/images', { allowFailedRequests });
});

test('Image shows its fallback when it fails before hydration (#31)', async ({
  page,
}) => {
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

test('Image fades in when it loads after hydration (#30)', async ({ page }) => {
  // Hold back the image until React is there.
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/test.png', async (route) => {
    await released;
    await route.continue();
  });
  // The load event waits for the image, so do not wait for it.
  await page.goto('/images', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === 'true',
  );
  const image = page.locator('#ok');

  await expect(image).toHaveAttribute('data-state', 'loading');
  await expect(image).toHaveCSS('opacity', '0');

  release();

  await expect(image).toHaveAttribute('data-state', 'loaded');
  await expect(image).toHaveCSS('opacity', '1');
});
