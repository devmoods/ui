// jsdom has no layout, no inert and no modal <dialog>, and its keys are made
// up. useHotkeys.spec.tsx covers the rules; this checks them with real keys.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('useHotkeys runs shortcuts with real keys', async ({ page }) => {
  await expectCleanHydration(page, '/hotkeys');
  const log = page.locator('#log');
  const search = page.getByRole('searchbox', { name: 'Search' });

  // ⌘K on a Mac, Ctrl+K elsewhere, as the hook reads the platform. A
  // hidden aria-modal element in the page does not stop it.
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

  // Space and arrows keep working in a checkbox and a radio group.
  const agree = page.getByRole('checkbox', { name: 'Agree' });
  await agree.focus();
  await page.keyboard.press('Space');

  await expect(agree).toBeChecked();

  await page.getByRole('radio', { name: 'Small' }).focus();
  await page.keyboard.press('ArrowDown');

  await expect(page.getByRole('radio', { name: 'Large' })).toBeChecked();
  await expect(log).toHaveText('palette,?,palette');

  // Inert content that is not a modal does not stop shortcuts.
  await page.evaluate(() => {
    const aside = document.createElement('aside');
    aside.inert = true;
    document.body.append(aside);
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.keyboard.press('g');

  await expect(log).toHaveText('palette,?,palette,g');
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

  // A native <dialog> opened with showModal(), inside a panel with its own
  // shortcut. Only the one inside the dialog runs.
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const close = page.getByRole('button', { name: 'Close dialog' });

  await expect(close).toBeVisible();

  await close.focus();
  await page.keyboard.press('g');
  await page.keyboard.press('Delete');
  await page.keyboard.press('x');

  await expect(log).toHaveText('modal n,g,dialog x');

  await close.click();
  await page.keyboard.press('g');

  await expect(log).toHaveText('modal n,g,dialog x,g');

  // A modal in a shadow root, which the page can not query. Ctrl+K also
  // runs in fields and shadow roots, so only the modal stops it.
  await page.evaluate(() => {
    const host = document.createElement('div');
    document.body.append(host);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const button = document.createElement('button');
    button.textContent = 'In shadow';
    dialog.append(button);
    host.attachShadow({ mode: 'open' }).append(dialog);
    button.focus();
  });
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('button', { name: 'Open modal' }).focus();
  await page.keyboard.press('g');

  await expect(log).toHaveText('modal n,g,dialog x,g,g');
});

test('useHotkeys lets a Tooltip close on Escape first', async ({ page }) => {
  await expectCleanHydration(page, '/hotkeys');
  const log = page.locator('#log');
  // Keyboard focus shows the tooltip of the button in the panel.
  await page.getByRole('button', { name: 'Open modal' }).focus();
  await page.keyboard.press('Tab');

  await expect(page.getByRole('tooltip')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('tooltip')).toBeHidden();
  await expect(log).toHaveText('');

  // The next Escape is the panel's.
  await page.keyboard.press('Escape');

  await expect(log).toHaveText('panel escape');
});
