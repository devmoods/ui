import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/modal-stack');
});

// Keep the browser's real watcher. Android Back requests a close without
// sending any keyboard event, unlike pressing Escape on the desktop.
async function platformBack(page: Page) {
  test.skip(
    !(await page.evaluate(() => 'CloseWatcher' in window)),
    'No platform close requests',
  );

  const back = await page.evaluateHandle(() => {
    interface Watcher {
      requestClose(): void;
    }
    const win = window as typeof window & { CloseWatcher: new () => Watcher };
    let press: () => void;
    win.CloseWatcher = class extends win.CloseWatcher {
      constructor() {
        super();
        press = () => this.requestClose();
      }
    };
    return () => press();
  });
  return () => back.evaluate((press) => press());
}

test('a field can stop Escape without losing the editor or the next Back', async ({
  page,
}) => {
  const back = await platformBack(page);
  const edit = page.getByRole('button', { name: 'Edit Kari' });
  const modal = page.getByRole('dialog', { name: 'Kari', exact: true });
  const field = modal.getByRole('textbox', { name: 'Nickname' });
  await edit.press('Enter');
  await field.fill('K');

  await field.press('Escape');

  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await expect(modal).toBeVisible();

  await back();

  await expect(modal).toBeHidden();
  await expect(edit).toBeFocused();
});

test('a platform close request dismisses only the top dialog and leaves history alone', async ({
  page,
}) => {
  const back = await platformBack(page);
  const history = () =>
    page.evaluate(() => [location.href, window.history.length]);
  const before = await history();
  const edit = page.getByRole('button', { name: 'Edit Kari' });
  const modal = page.getByRole('dialog', { name: 'Kari', exact: true });
  const remove = modal.getByRole('button', { name: 'Delete' });
  const question = page.getByRole('dialog', { name: 'Delete Kari?' });

  await edit.press('Enter');
  await remove.press('Enter');

  await expect(question).toBeVisible();
  expect(await history()).toEqual(before);

  await back();

  await expect(question).toBeHidden();
  await expect(remove).toBeFocused();
  expect(await history()).toEqual(before);

  await back();

  await expect(modal).toBeHidden();
  await expect(edit).toBeFocused();
  expect(await history()).toEqual(before);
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

test('a question that removes the Modal it was asked from gives focus to what opened it', async ({
  page,
}) => {
  const edit = page.getByRole('button', { name: 'Edit item' });
  const modal = page.getByRole('dialog', { name: 'Item', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Delete the item?' });
  await edit.press('Enter');
  const remove = modal.getByRole('button', { name: 'Delete' });
  await remove.press('Enter');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();

  await remove.press('Enter');
  await dialog.getByRole('button', { name: 'Confirm' }).click();

  await expect(modal).toHaveCount(0);
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();
});

test('a modal that opens as another closes gives focus to what opened the first', async ({
  page,
}) => {
  const signUp = page.getByRole('button', { name: 'Sign up' });
  const first = page.getByRole('dialog', { name: 'Step 1' });
  const second = page.getByRole('dialog', { name: 'Step 2' });
  const next = first.getByRole('button', { name: 'Next' });
  await signUp.press('Enter');
  await next.press('Enter');

  await expect(first).toBeHidden();
  await expect(second).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(second).toBeHidden();
  await expect(signUp).toBeFocused();

  await signUp.press('Enter');
  await next.press('Enter');
  await second.getByRole('button', { name: 'Back' }).press('Enter');

  await expect(second).toBeHidden();
  await expect(next).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(first).toBeHidden();
  await expect(signUp).toBeFocused();
});

for (const name of ['First', 'Last']) {
  test(`a modal opened again from the one on top of it can be used (${name} in the page)`, async ({
    page,
  }) => {
    const lower = page.getByRole('dialog', { name: `${name} order` });
    const upper = page.getByRole('dialog', { name: `${name} receipt` });
    const reopen = upper.getByRole('button', { name: 'Open the order' });

    await page.getByRole('button', { name: `${name} order` }).press('Enter');
    await lower.getByRole('button', { name: 'Pay' }).press('Enter');

    await expect(upper).toBeVisible();

    await upper.getByRole('button', { name: 'Close the order' }).click();

    await expect(lower).toBeHidden();

    // It is on top now, and a click checks that nothing covers it.
    await reopen.press('Enter');
    await lower.getByRole('button', { name: 'Count' }).click();

    await expect(lower.getByText('1 click')).toBeVisible();

    // The other one gets focus back, and can be used again.
    await page.keyboard.press('Escape');

    await expect(lower).toBeHidden();
    await expect(reopen).toBeFocused();

    await upper.getByRole('button', { name: 'Done' }).click();

    await expect(upper).toBeHidden();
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
    const edit = page.getByRole('button', { name: 'Edit Nora' });
    const modal = page.getByRole('dialog', { name: 'Nora', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Delete Nora?' });
    const remove = modal.getByRole('button', { name: 'Delete' });

    await edit.press('Enter');
    await remove.press('Enter');

    await expect(dialog).toBeVisible();

    // Only the dialog closes.
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();

    await remove.press('Enter');

    await expect(dialog).toBeVisible();

    // Both close at once.
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(edit).toBeFocused();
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
