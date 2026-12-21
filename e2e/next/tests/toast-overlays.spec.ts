// Toasts shown while a popup is open, and popups opened from a toast. The
// toasts are in the top layer, and a modal makes the rest of the page inert.
// jsdom has neither, so this needs a browser.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/toast-overlays');
});

/** A toast, in the live region of the toast region. */
function toast(page: Page, title: string) {
  return page
    .locator('[data-dmk-toasts] > [aria-live] > div')
    .filter({ hasText: title });
}

test('the toast region is open without a backdrop', async ({ page }) => {
  // iOS Safari takes a backdrop over the page for a dimmed page, and then
  // keeps the old color behind the notch when the theme changes.
  const region = page.locator('[data-dmk-toasts]');

  expect(await region.evaluate((el) => el.matches(':popover-open'))).toBe(true);
  expect(
    await region.evaluate((el) => getComputedStyle(el, '::backdrop').display),
  ).toBe('none');
});

test('a toast shown while a Modal is open can be clicked', async ({ page }) => {
  await page.getByRole('button', { name: 'Open modal' }).click();
  const modal = page.getByRole('dialog', { name: 'Edit' });
  await modal.getByRole('button', { name: 'Save in modal' }).click();

  await toast(page, 'Saved in modal')
    .getByRole('button', { name: 'Undo' })
    .click();

  await expect(page.getByLabel('Undone')).toHaveText('modal');
  // A click on the toast is not a click outside the modal.
  await expect(modal).toBeVisible();
});

test('a toast shown in a native modal <dialog> can be clicked', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Native dialog' });
  await dialog.getByRole('button', { name: 'Save in dialog' }).click();

  await toast(page, 'Saved in dialog')
    .getByRole('button', { name: 'Undo' })
    .click();

  await expect(page.getByLabel('Undone')).toHaveText('dialog');
  await expect(dialog).toBeVisible();

  // After the dialog closes, the toast is back on the page, and still works.
  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Open modal' }).click();
  await page
    .getByRole('dialog', { name: 'Edit' })
    .getByRole('button', { name: 'Save in modal' })
    .click();
  await toast(page, 'Saved in modal')
    .getByRole('button', { name: 'Undo' })
    .click();

  await expect(page.getByLabel('Undone')).toHaveText('modal');
});

test('a toast shown while ImageLightbox is open can be clicked', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Show photos' }).click();
  const lightbox = page.getByRole('dialog');

  await expect(lightbox).toBeVisible();

  await toast(page, 'Saved in photos')
    .getByRole('button', { name: 'Undo' })
    .click();

  await expect(page.getByLabel('Undone')).toHaveText('photos');
  await expect(lightbox).toBeVisible();
});

test('a new toast keeps focus on the button of another toast', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Save twice' }).click();
  const undo = toast(page, 'Saved in first').getByRole('button', {
    name: 'Undo',
  });
  await undo.focus();

  await expect(toast(page, 'Second toast')).toBeVisible();
  await expect(undo).toBeFocused();
});

test('a popup opened from a toast can be clicked', async ({ page }) => {
  await page.getByRole('button', { name: 'Share' }).click();
  await toast(page, 'Shared').getByRole('button', { name: 'Details' }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();

  await expect(page.getByLabel('Undone')).toHaveText('copied');
});

test('useConfirm asked from a native [popover] with the mouse shows on top of it', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open popover' }).click();
  await page.getByRole('button', { name: 'Delete in popover' }).click();
  const question = page.getByRole('dialog', { name: 'Delete the file?' });

  await expect(question).toBeVisible();

  // A click reaches it: it is on top, and in the popover.
  await question.getByRole('button', { name: 'Confirm' }).click();

  await expect(page.getByLabel('Answer')).toHaveText('yes');
});

test('a toast that fades out lets clicks through at once', async ({ page }) => {
  await page.getByRole('button', { name: 'Save twice' }).click();
  const first = toast(page, 'Saved in first');
  const box = (await first.boundingBox())!;
  await first.getByRole('button', { name: 'Undo' }).click();

  // Still on screen while it fades, but the page under it gets the click.
  const hit = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[data-dmk-toasts]') != null,
    [box.x + box.width / 2, box.y + box.height / 2],
  );

  expect(hit).toBe(false);
});

test('useConfirm asked after its dialog closed shows on the page', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await page.getByRole('button', { name: 'Close and delete' }).click();
  const question = page.getByRole('dialog', { name: 'Delete the draft?' });

  await expect(question).toBeVisible();

  await question.getByRole('button', { name: 'Confirm' }).click();

  await expect(page.getByLabel('Answer')).toHaveText('yes');
});
