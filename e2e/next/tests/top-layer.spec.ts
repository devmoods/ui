// A Modal opened from a native <dialog> or [popover] goes into it. On the
// body it would be behind it, and inert under a modal <dialog>. jsdom has
// no top layer and no inert, so this needs a browser.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/top-layer');
});

for (const name of ['chart popover', 'shadow chart']) {
  test(`Escape dismisses a hovered value before closing the ${name}`, async ({
    page,
  }) => {
    await page.getByRole('button', { name: `Open ${name}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Price history' });
    const details = dialog.getByRole('button', { name: 'Details' });
    const chart = dialog.getByRole('img', { name: 'Price' });

    await details.focus();
    await chart.hover({ position: { x: 10, y: 10 } });

    await expect(chart).toHaveAccessibleDescription('10');
    await expect(details).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(chart).toHaveAccessibleDescription('20');
    await expect(details).toBeFocused();
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
  });
}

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

test('a replacement follows the caller into a new native dialog', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await page.getByRole('button', { name: 'More' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Project actions' }),
  ).toBeVisible();

  // The host app closes the first editor while its request is pending.
  await page
    .getByLabel('Native dialog')
    .evaluate((dialog: HTMLDialogElement) => dialog.close());
  const next = page.getByLabel('Next dialog');
  const menu = next.getByRole('button', { name: 'File menu' });
  await menu.click();

  await expect(page.getByLabel('Chosen action')).toHaveText('cancelled');

  const sheet = next.getByRole('dialog', { name: 'File actions' });
  await sheet.getByRole('button', { name: 'Download' }).click();

  await expect(next.getByRole('status', { name: 'File action' })).toHaveText(
    'export',
  );
  await expect(menu).toBeFocused();
});

test('Escape returns focus to the button inside a shadow root', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: 'Shadow actions' });
  await trigger.press('Enter');

  await expect(page.getByRole('searchbox')).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(trigger).toBeFocused();
});

test('Escape returns focus to a clicked button even when the browser leaves it unfocused', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: 'Page actions' });
  await trigger.locator('span').click();

  await expect(page.getByRole('searchbox')).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(trigger).toBeFocused();
});

test('Enter in action search leaves the form around the native dialog alone', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await page.getByRole('button', { name: 'More' }).click();
  const sheet = page.getByRole('dialog', { name: 'Project actions' });
  const search = sheet.getByRole('searchbox');
  await search.fill('mov');
  await search.press('Enter');

  await expect(page.getByLabel('Form status')).toHaveText('Editing');

  await sheet.getByRole('button', { name: 'Move' }).click();

  await expect(page.getByLabel('Chosen action')).toHaveText('relocate');

  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByLabel('Form status')).toHaveText('Saved');
});

test('Enter after clicking Open dialog puts the sheet in the focused dialog', async ({
  page,
}) => {
  // Keep the opening click recent even on a slow test runner.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(60_000);
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const outer = page.getByLabel('Native dialog');
  const more = outer.getByRole('button', { name: 'More' });

  await expect(more).toBeFocused();

  await page.keyboard.press('Enter');
  await page.clock.resume();
  const sheet = outer.getByRole('dialog', { name: 'Project actions' });

  await expect(sheet).toBeVisible();

  await sheet.getByRole('button', { name: 'Move' }).click();

  await expect(page.getByLabel('Chosen action')).toHaveText('relocate');
  await expect(more).toBeFocused();
});

test('typing in Search continues when the dialog becomes a phone sheet', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await page.getByRole('button', { name: 'More' }).click();
  const sheet = page.getByRole('dialog', { name: 'Project actions' });
  const search = sheet.getByRole('searchbox');

  await expect(search).toBeFocused();

  await page.keyboard.type('m');
  await page.setViewportSize({ width: 390, height: 844 });

  await expect(sheet).toHaveCSS('bottom', '0px');

  await page.keyboard.type('ov');

  await expect(search).toHaveValue('mov');
  await expect(search).toBeFocused();
  await expect(sheet.getByRole('button', { name: 'Make a copy' })).toHaveCount(
    0,
  );

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page.getByLabel('Chosen action')).toHaveText('relocate');
});

for (const late of [false, true]) {
  test(`fixed Modal protects only its native parent opened ${late ? 'after' : 'before'} mount`, async ({
    page,
  }) => {
    const parent = page.locator('dialog[aria-label="Parent"]');
    const mount = page.getByRole('button', { name: 'Mount fixed' });
    if (late) {
      await mount.click();
      await parent
        .getByText('Inside', { exact: true })
        .waitFor({ state: 'attached' });
    }
    await parent.evaluate((d: HTMLDialogElement) => d.showModal());
    if (!late) {
      await parent.getByRole('button', { name: 'Start work' }).click();
    }
    const inside = parent.getByRole('button', { name: 'Inside' });
    await inside.focus();

    await expect(inside).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(parent).toBeVisible();

    const above = parent.locator('dialog[aria-label="Above"]');
    await above.evaluate((d: HTMLDialogElement) => d.showModal());
    await above.getByRole('button', { name: 'Top' }).focus();
    await page.keyboard.press('Escape');

    await expect(above).toBeHidden();
    await expect(parent).toBeVisible();
  });
}

test('Escape protects the native dialog when a pending action removes focus', async ({
  page,
}) => {
  const parent = page.locator('dialog[aria-label="Parent"]');
  await parent.evaluate((d: HTMLDialogElement) => d.showModal());
  await parent.getByRole('button', { name: 'Start work' }).click();
  await parent.getByRole('button', { name: 'Inside' }).press('Enter');

  await expect(parent.getByText('Processing')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(parent).toBeVisible();

  // Losing focus in the dialog above it must still allow that one to close.
  const above = parent.locator('dialog[aria-label="Above"]');
  await above.evaluate((d: HTMLDialogElement) => d.showModal());
  await above.getByRole('button', { name: 'Top' }).evaluate((button) => {
    button.focus();
    button.remove();
  });
  await page.keyboard.press('Escape');

  await expect(above).toBeHidden();
  await expect(parent).toBeVisible();
});
