import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/prompt');
});

for (const from of ['a button', 'a menu'] as const) {
  test(`a prompt from ${from} focuses its field in the same tap`, async ({
    page,
  }) => {
    if (from === 'a menu') {
      await page.getByRole('button', { name: 'Board' }).tap();
    }
    const trigger =
      from === 'a menu'
        ? page.getByRole('menuitem', { name: 'Rename from the menu' })
        : page.getByRole('button', { name: 'Rename', exact: true });

    await expect(trigger).toBeVisible();

    // The last listener for the tap. iOS opens the keyboard only for a field
    // that has focus by then.
    await page.evaluate(() => {
      window.addEventListener('click', () => {
        const field = document.activeElement;
        document.body.dataset.selected =
          field instanceof HTMLInputElement
            ? field.value.slice(field.selectionStart!, field.selectionEnd!)
            : `focus is on ${field?.tagName}`;
      });
    });
    await trigger.tap();

    await expect(page.locator('body')).toHaveAttribute(
      'data-selected',
      'Kitchen',
    );

    await page.keyboard.type('Garden');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { name: 'Garden' })).toBeVisible();
  });
}

test('the app sets the room for the home indicator with --safe-area-bottom', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Rename', exact: true }).tap();
  const sheet = page.getByRole('dialog', { name: 'Rename the board' });

  await expect(sheet).toHaveCSS('padding-bottom', '0px');

  await page.evaluate(() =>
    document.documentElement.style.setProperty('--safe-area-bottom', '20px'),
  );

  await expect(sheet).toHaveCSS('padding-bottom', '20px');
});
