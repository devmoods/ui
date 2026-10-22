// What the user sees before JavaScript has loaded: the server HTML and CSS,
// with JavaScript turned off.
import { expect, test, type Page } from '@playwright/test';

import { knownBug, luminance } from './helpers';

test.use({ javaScriptEnabled: false });

async function bodyLuminance(page: Page) {
  const color = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  return luminance(color);
}

test.describe('light mode', () => {
  test.use({ colorScheme: 'light' });

  test('the page is light with respectDefaultDarkMode (#18)', async ({
    page,
  }) => {
    knownBug(18);
    await page.goto('/server');
    expect(await bodyLuminance(page)).toBeGreaterThan(0.5);
  });
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('the page is dark with respectDefaultDarkMode', async ({ page }) => {
    await page.goto('/server');
    expect(await bodyLuminance(page)).toBeLessThan(0.5);
  });
});

test('a Server Component page shows its content', async ({ page }) => {
  await page.goto('/server');
  await expect(
    page.getByRole('heading', { name: 'Server page' }),
  ).toBeVisible();
  await expect(page.getByText('Card 3')).toBeVisible();
});

test('images are visible (#30)', async ({ page }) => {
  knownBug(30);
  await page.goto('/images');
  for (const image of [page.locator('#ok'), page.locator('#avatar img')]) {
    await expect(image).toHaveJSProperty('complete', true);
    await expect(image).toHaveCSS('opacity', '1');
  }
});

test.describe('phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test('responsive props show the phone layout (#22)', async ({ page }) => {
    knownBug(22);
    await page.goto('/responsive');
    await expect(page.locator('#row')).toHaveCSS('flex-direction', 'column');
    // The sidebar is closed, so the content has the full width.
    const content = await page.locator('#content').boundingBox();
    expect(content?.width).toBeGreaterThan(300);
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1300, height: 900 } });

  test('responsive props show the desktop layout', async ({ page }) => {
    await page.goto('/responsive');
    await expect(page.locator('#row')).toHaveCSS('flex-direction', 'row');
    await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
  });
});
