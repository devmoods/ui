// What the user sees before JavaScript has loaded: the server HTML and CSS,
// with JavaScript turned off.
import { expect, test, type Page } from '@playwright/test';

import { luminance } from './helpers';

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
    await page.goto('/responsive');
    await expect(page.locator('#row')).toHaveCSS('flex-direction', 'column');
    // The sidebar is closed, so the content has the full width.
    const content = await page.locator('#content').boundingBox();
    expect(content?.width).toBeGreaterThan(300);
    await expect(page.getByRole('link', { name: 'Home' })).toBeHidden();
    // The menu button in the header, not the one in the closed sidebar.
    await expect(page.locator('button[data-open]')).toHaveCount(2);
    await expect(page.locator('button[data-open]').first()).toBeVisible();
    await expect(page.locator('#details')).toHaveCSS(
      'grid-template-columns',
      /^[\d.]+px$/,
    );
    await expect(page.locator('#buy')).toHaveCSS('height', '56px');
  });

  test('printing uses the desktop layout', async ({ page }) => {
    await page.emulateMedia({ media: 'print' });
    await page.goto('/responsive');
    await expect(page.locator('#row')).toHaveCSS('flex-direction', 'row');
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1300, height: 900 } });

  test('responsive props show the desktop layout', async ({ page }) => {
    await page.goto('/responsive');
    await expect(page.locator('#row')).toHaveCSS('flex-direction', 'row');
    await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
    for (const button of await page.locator('button[data-open]').all()) {
      await expect(button).toBeHidden();
    }
    await expect(page.locator('#details')).toHaveCSS(
      'grid-template-columns',
      /^[\d.]+px [\d.]+px$/,
    );
    await expect(page.locator('#buy')).toHaveCSS('height', '48px');
  });

  // The fade is driven by the scroll position in CSS. The CSS minifier once
  // moved the `animation` shorthand after `animation-timeline`, which reset
  // the timeline, and the fade showed all the time in the published CSS.
  test('the sidebar fade shows only when the menu is scrolled', async ({
    page,
  }) => {
    await page.goto('/responsive');
    const sidebar = page.locator('aside');
    const fadeOpacity = () =>
      sidebar.evaluate((el) => getComputedStyle(el, '::before').opacity);

    expect(
      await sidebar.evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeGreaterThan(24);
    await expect.poll(fadeOpacity).toBe('0');

    await sidebar.evaluate((el) => el.scrollTo(0, 24));
    await expect.poll(fadeOpacity).toBe('1');

    await sidebar.evaluate((el) => el.scrollTo(0, 0));
    await expect.poll(fadeOpacity).toBe('0');
  });

  // The fade once stuck below the padding of the sidebar. That left a gap
  // under the header, where items showed at full strength.
  test('the sidebar fade starts at the top edge of the sidebar', async ({
    page,
  }) => {
    await page.goto('/responsive');
    const sidebar = page.locator('aside');
    await sidebar.evaluate((el) => el.scrollTo(0, 200));

    // What is at this distance from the top edge of the sidebar: the
    // sidebar itself (its fade), or a menu item.
    const tagAt = (offset: number) =>
      sidebar.evaluate((el, y) => {
        const rect = el.getBoundingClientRect();
        return document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + y,
        )?.tagName;
      }, offset);

    // Menu items scroll under the whole top of the sidebar.
    expect(await tagAt(1)).not.toBe('ASIDE');
    expect(await tagAt(23)).not.toBe('ASIDE');

    // The fade does not take clicks. With clicks turned on, it shows where
    // it is: over the first 24px.
    await sidebar.evaluate((el) => {
      const style = document.createElement('style');
      style.textContent = 'aside::before { pointer-events: auto !important; }';
      el.append(style);
    });
    expect(await tagAt(1)).toBe('ASIDE');
    expect(await tagAt(23)).toBe('ASIDE');
    expect(await tagAt(25)).not.toBe('ASIDE');
  });
});
