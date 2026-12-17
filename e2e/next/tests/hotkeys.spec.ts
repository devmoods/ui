// jsdom has no layout, no inert and no modal <dialog>, and its keys are made
// up. useHotkeys.spec.tsx covers the rules; this checks them with real keys.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('useHotkeys runs shortcuts with real keys', async ({ page }) => {
  await expectCleanHydration(page, '/hotkeys');
  const log = page.locator('#log');
  const search = page.getByRole('searchbox', { name: 'Search' });

  // ⌘K on a Mac, Ctrl+K elsewhere, as the hook reads the platform.
  await page.keyboard.press('ControlOrMeta+k');
  await expect(log).toHaveText('palette');

  // Shift+/ types `?` on the US layout Playwright uses.
  await page.keyboard.press('Shift+Slash');
  await expect(log).toHaveText('palette,?');

  // `/` moves focus to search, and is not typed into it.
  await page.keyboard.press('Slash');
  await expect(search).toBeFocused();
  // Typing in the field is not a shortcut, but Ctrl+K still is.
  await page.keyboard.type('go');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(search).toHaveValue('go');
  await expect(log).toHaveText('palette,?,palette');
});

test('useHotkeys waits while a modal is open', async ({ page }) => {
  await expectCleanHydration(page, '/hotkeys');
  const log = page.locator('#log');

  await page.getByRole('button', { name: 'Open modal' }).click();
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).focus();
  // The page's `g` waits, the Modal's own `n` runs.
  await page.keyboard.press('g');
  await page.keyboard.press('n');
  await expect(log).toHaveText('modal n');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Edit' })).toBeHidden();
  await page.keyboard.press('g');
  await expect(log).toHaveText('modal n,g');

  // A native <dialog> opened with showModal().
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await expect(page.getByRole('dialog', { name: 'Native' })).toBeVisible();
  await page.keyboard.press('g');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.keyboard.press('g');
  await expect(log).toHaveText('modal n,g,g');
});
