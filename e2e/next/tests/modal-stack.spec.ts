import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/modal-stack');
});

for (const name of ['Kari', 'Ola']) {
  test(`a Dialog beside the open Modal of ${name} can be used`, async ({
    page,
  }) => {
    const edit = page.getByRole('button', { name: `Edit ${name}` });
    const modal = page.getByRole('dialog', { name, exact: true });
    const dialog = page.getByRole('dialog', { name: `Delete ${name}?` });
    // Keys, as Safari does not focus a button that is clicked.
    await edit.press('Enter');
    const remove = modal.getByRole('button', { name: 'Delete' });
    await remove.press('Enter');

    // A click checks that nothing covers the button. Only the dialog closes.
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();

    await remove.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();

    // A click beside the dialog is on its own backdrop.
    await remove.press('Enter');
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);

    await expect(dialog).toBeHidden();
    await expect(modal).toBeVisible();

    // Both close at once.
    await modal.getByRole('button', { name: 'Delete' }).press('Enter');
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(modal).toBeHidden();
    await expect(edit).toBeFocused();
  });
}

test('a CommandPalette beside an open Modal takes the typing', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Edit Kari' }).click();
  await page.getByRole('button', { name: 'Search' }).click();
  const search = page.getByRole('combobox');

  await expect(search).toBeFocused();

  await page.keyboard.type('osl');

  await expect(search).toHaveValue('osl');
  await expect(page.getByRole('option', { name: 'Oslo' })).toBeVisible();
});

for (const end of ['Escape', 'Confirm']) {
  test(`${end} on a question from a menu gives focus to the menu button`, async ({
    page,
  }) => {
    const actions = page.getByRole('button', { name: 'Actions', exact: true });
    const question = page.getByRole('dialog', { name: 'Remove the file?' });
    await actions.press('Enter');
    await page.getByRole('menuitem', { name: 'Remove' }).press('Enter');

    await expect(question).toBeVisible();

    if (end === 'Escape') {
      await page.keyboard.press('Escape');
    } else {
      await question.getByRole('button', { name: end }).click();
    }

    await expect(question).toBeHidden();
    await expect(actions).toBeFocused();
  });
}

test.describe('in a native dialog in a shadow root', () => {
  test.beforeEach(async ({ page }) => {
    await page.getByRole('button', { name: 'Web component' }).click();
  });

  test('a Dialog beside an open Modal can be used', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: 'Delete Nora?' });
    await page.getByRole('button', { name: 'Edit Nora' }).press('Enter');
    const remove = page
      .getByRole('dialog', { name: 'Nora', exact: true })
      .getByRole('button', { name: 'Delete' });
    await remove.press('Enter');
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();

    await remove.press('Enter');
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Edit Nora' })).toBeFocused();
  });

  test('a question from a menu gives focus to the menu button', async ({
    page,
  }) => {
    const actions = page.getByRole('button', { name: 'Shadow actions' });
    const question = page.getByRole('dialog', { name: 'Remove the file?' });
    await actions.press('Enter');
    await page.getByRole('menuitem', { name: 'Remove' }).press('Enter');
    await question.getByRole('button', { name: 'Confirm' }).click();

    await expect(question).toBeHidden();
    await expect(actions).toBeFocused();
  });
});
