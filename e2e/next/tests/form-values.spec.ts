// Fields for dates, times and numbers send a fixed format in a plain form.
import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration, waitForHydration } from './helpers';

const field = (page: Page, name: string) =>
  page.getByRole('combobox', { name, exact: true });

const search = (page: Page) =>
  page.getByRole('button', { name: 'Search' }).click();

// What the form has now, without sending it.
const values = (page: Page) =>
  field(page, 'Day').evaluate((input: HTMLInputElement) =>
    [...new FormData(input.form!).values()].join(' '),
  );

const expectSent = (page: Page, sent: Record<string, string>) =>
  expect(page.getByLabel('Sent')).toHaveText(JSON.stringify(sent));

for (const label of ['Rating', 'Theme']) {
  for (const stop of [false, true]) {
    test(`${label} submits the new choice after a canceled label click (stop propagation: ${stop})`, async ({
      page,
    }) => {
      await expectCleanHydration(page, '/form-values');
      const form = page.getByRole('form', { name: label, exact: true });
      const radio = (value: number) =>
        form.locator(`input[type="radio"][value="${value}"]`);
      const first =
        label === 'Rating'
          ? form.locator('label').nth(1)
          : form.getByText('Theme 1', { exact: true });
      const submitted = () =>
        form.evaluate((node: HTMLFormElement) =>
          new FormData(node).get('choice'),
        );

      if (stop) {
        await form.getByLabel('Stop propagation').check();
      }

      await expect(radio(2)).toBeChecked();

      await first.click();

      await expect.poll(submitted).toBe('3');
      await expect(radio(3)).toBeChecked();
      await expect(form.getByLabel('Changes')).toHaveText('0');

      await first.click();

      await expect(radio(1)).toBeChecked();
      await expect.poll(submitted).toBe('1');
      await expect(form.getByLabel('Changes')).toHaveText('1');
    });
  }
}

for (const label of ['Email', 'Sync']) {
  test(`controlled ${label} keeps the app value after a canceled click`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/form-values');
    const form = page.getByRole('form', { name: `Controlled ${label}` });
    const option = form.getByText(label, { exact: true });
    const input = form.getByLabel(label);
    const changes = form.getByLabel('Changes');
    const submitted = () =>
      form.evaluate((node: HTMLFormElement) =>
        new FormData(node).get('enabled'),
      );

    await option.click();

    await expect(changes).toHaveText('1');
    await expect(input).toHaveAttribute('aria-checked', 'true');
    await expect.poll(submitted).toBe('yes');
    await expect(input).toBeChecked();

    await option.click();

    await expect(changes).toHaveText('2');
    await expect(input).toHaveAttribute('aria-checked', 'false');
    await expect.poll(submitted).toBeNull();
    await expect(input).not.toBeChecked();
  });

  test(`${label} keeps the next click and a reset after cancellation`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/form-values');
    const form = page.getByRole('form', { name: 'Options' });
    const option = form.getByText(label, { exact: true });
    const input = form.getByLabel(label);
    const changes = form.getByLabel('Changes', { exact: true });
    const cancel = form.getByRole('button', { name: 'Cancel changes' });
    const allow = form.getByRole('button', { name: 'Allow changes' });

    await cancel.click();
    await option.click();

    await expect(input).not.toBeChecked();
    await expect(changes).toHaveText('0');

    await allow.click();
    await option.click();

    await expect(input).toBeChecked();
    await expect(changes).toHaveText('1');

    // Do both before the browser runs any queued microtasks.
    await cancel.click();
    await input.evaluate((control: HTMLInputElement) => {
      control.labels![0].click();
      control.form!.reset();
    });

    await expect(input).not.toBeChecked();
    await expect(changes).toHaveText('1');

    await allow.click();
    await option.click();

    await expect(input).toBeChecked();
    await expect(changes).toHaveText('2');
  });
}

test.describe('before JavaScript has loaded', () => {
  test.use({ javaScriptEnabled: false });

  test('the form sends the default values', async ({ page }) => {
    await page.goto('/form-values');

    await expect(field(page, 'Day')).toHaveValue('20.10.2026');
    await expect(page.getByLabel('Price')).toHaveValue('1,5');
    await expect(page.getByLabel('Weight')).toHaveValue('2,5');

    await search(page);

    await expectSent(page, {
      day: '2026-10-20',
      time: '14:30',
      from: '',
      to: '',
      price: '1.5',
      weight: '2.5',
    });
  });
});

test('a code and a search typed while the page loads are kept', async ({
  page,
}) => {
  let load = () => {};
  const typed = new Promise<void>((resolve) => {
    load = resolve;
  });
  await page.route('**/*.js*', async (route) => {
    await typed;
    await route.continue();
  });
  await page.goto('/one-time-code', { waitUntil: 'commit' });
  const code = page.getByLabel('Code', { exact: true });

  await page.getByRole('searchbox').fill('kiwi');
  await code.fill('12-34');
  load();
  await waitForHydration(page);

  await expect(code).toHaveValue('1234');
  await expect(page.getByLabel('Codes')).toHaveText('1234');

  // The caret is at the end, so the next digit replaces the last one.
  await page.keyboard.press('9');

  await expect(code).toHaveValue('1239');
  await expect(page.getByLabel('Codes')).toHaveText('1234 1239');

  await page.getByRole('button', { name: 'Clear search' }).click();

  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('text typed while the page loads is kept and sent', async ({ page }) => {
  let load = () => {};
  const typed = new Promise<void>((resolve) => {
    load = resolve;
  });
  await page.route('**/*.js*', async (route) => {
    await typed;
    await route.continue();
  });
  await page.goto('/form-values', { waitUntil: 'commit' });

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Time').fill('9:05');
  await page.getByLabel('Price').fill('1234,25');
  await page.getByLabel('Weight').fill('3,5');
  await field(page, 'Period').fill('1.10.2026 - 5.10.2026');
  load();
  await waitForHydration(page);

  // Focus has left the first two, so they are saved without a blur. The user is
  // still in the last one.
  await expect.poll(() => values(page)).toBe('2026-04-03 09:05   1234.25 3.5');
  await expect(field(page, 'Period')).toHaveValue('1.10.2026 - 5.10.2026');

  await search(page);

  await expectSent(page, {
    day: '2026-04-03',
    time: '09:05',
    from: '2026-10-01',
    to: '2026-10-05',
    price: '1234.25',
    weight: '3.5',
  });
});

test('the form sends what the user typed', async ({ page }) => {
  await expectCleanHydration(page, '/form-values');

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Time').fill('9:05');
  await page.getByLabel('Price').fill('1234,25');
  await page.getByLabel('Weight').fill('3,5');
  await field(page, 'Period').fill('1.10.2026 - 5.10.2026');
  // Leaves the last field, which saves its text.
  await search(page);

  await expectSent(page, {
    day: '2026-04-03',
    time: '09:05',
    from: '2026-10-01',
    to: '2026-10-05',
    price: '1234.25',
    weight: '3.5',
  });
});

test('text that is not saved yet is sent, and a missing date stops the form', async ({
  page,
}) => {
  await expectCleanHydration(page, '/form-values');
  // Without moving focus, like a keyboard shortcut.
  const send = () =>
    field(page, 'Day').evaluate((input: HTMLInputElement) =>
      input.form!.requestSubmit(),
    );

  await field(page, 'Day').fill('');
  await send();

  await expect(field(page, 'Day')).toBeFocused();

  await expectSent(page, {});

  await field(page, 'Day').fill('3.4.2026');
  await send();

  await expectSent(page, {
    day: '2026-04-03',
    time: '14:30',
    from: '',
    to: '',
    price: '1.5',
    weight: '2.5',
  });
});

test('a reset sends the default values again', async ({ page }) => {
  await expectCleanHydration(page, '/form-values');

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Day').press('Enter');
  await field(page, 'Time').fill('9:05');
  await field(page, 'Time').press('Enter');
  await page.getByLabel('Price').fill('2,75');
  await page.getByLabel('Weight').press('ArrowUp');

  await expect.poll(() => values(page)).toBe('2026-04-03 09:05   2.75 3');

  // Read in the same task as the reset.
  const right = await field(page, 'Day').evaluate((input: HTMLInputElement) => {
    input.form!.reset();
    return [...new FormData(input.form!).values()].join(' ');
  });

  expect(right).toBe('2026-10-20 14:30   1.5 2.5');
  await expect(field(page, 'Day')).toHaveValue('20.10.2026');
  await expect(field(page, 'Time')).toHaveValue('14:30');
  expect(await values(page)).toBe('2026-10-20 14:30   1.5 2.5');
});
