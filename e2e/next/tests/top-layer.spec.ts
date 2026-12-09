// A Modal opened from a native <dialog> or [popover] goes into it. On the
// body it would be behind it, and inert under a modal <dialog>. jsdom has
// no top layer and no inert, so this needs a browser.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/top-layer');
});

for (const name of ['dialog', 'popover']) {
  test(`a Modal in a native ${name} can be used, and Escape closes only it`, async ({
    page,
  }) => {
    await page.getByRole('button', { name: `Open ${name}` }).click();
    const outer = page.getByLabel(`Native ${name}`);
    await expect(outer).toBeVisible();

    await page.getByRole('button', { name: `Delete in ${name}` }).click();
    const modal = page.getByRole('dialog', { name: `Delete in ${name}?` });
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(outer).toBeVisible();

    // A click on the modal reaches it: it is on top, and not inert.
    await page.getByRole('button', { name: `Delete in ${name}` }).click();
    await modal.getByRole('button', { name: 'Yes' }).click();
    await expect(page.getByLabel(`Answer in ${name}`)).toHaveText('yes');
    await expect(outer).toBeVisible();
  });
}
