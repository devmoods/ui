import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
    Object.defineProperty(navigator, 'vendor', {
      get: () => 'Apple Computer, Inc.',
    });
  });
  await expectCleanHydration(page, '/mobile-menu');
});
test('Tab cycles in the mobile menu and outside controls are inert until Escape', async ({
  page,
}) => {
  const opener = page.getByRole('button', { name: 'Menu' }).first();
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  const first = dialog.getByRole('button', { name: 'Menu' });
  const last = dialog.getByRole('link');
  await last.focus();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  const outside = page.locator('#outside');
  await outside.focus();
  await expect(last).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await outside.focus();
  await expect(outside).toBeFocused();
});
test('toasts in main stay usable while the drawer covers the page', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeVisible();
  await undo.tap();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeVisible();
  await menu.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Save', exact: true }),
  ).toBeVisible();
});
test('menu items and sections use the theme focus ring and cursor', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const section = page.getByRole('button', { name: 'Shop' });
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('button', { name: 'Menu' })
    .focus();
  await page.keyboard.press('Tab');
  await expect(section).toBeFocused();
  await expect.soft(section).toHaveCSS('cursor', 'default');
  await expect.soft(section).toHaveCSS('outline-width', '4px');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Orders' })).toHaveCSS(
    'outline-width',
    '4px',
  );
});
