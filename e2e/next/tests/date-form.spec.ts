// Date and time fields that send a fixed format in a plain form.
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

test.describe('before JavaScript has loaded', () => {
  test.use({ javaScriptEnabled: false });

  test('the form sends the default values', async ({ page }) => {
    await page.goto('/date-form');

    await expect(field(page, 'Day')).toHaveValue('20.10.2026');

    await search(page);

    await expectSent(page, {
      day: '2026-10-20',
      time: '14:30',
      from: '',
      to: '',
    });
  });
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
  await page.goto('/date-form', { waitUntil: 'commit' });

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Time').fill('9:05');
  await field(page, 'Period').fill('1.10.2026 - 5.10.2026');
  load();
  await waitForHydration(page);

  // Focus has left the first two, so they are saved without a blur. The user is
  // still in the last one.
  await expect.poll(() => values(page)).toBe('2026-04-03 09:05  ');
  await expect(field(page, 'Period')).toHaveValue('1.10.2026 - 5.10.2026');

  await search(page);

  await expectSent(page, {
    day: '2026-04-03',
    time: '09:05',
    from: '2026-10-01',
    to: '2026-10-05',
  });
});

test('the form sends what the user typed', async ({ page }) => {
  await expectCleanHydration(page, '/date-form');

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Time').fill('9:05');
  await field(page, 'Period').fill('1.10.2026 - 5.10.2026');
  // Leaves the last field, which saves its text.
  await search(page);

  await expectSent(page, {
    day: '2026-04-03',
    time: '09:05',
    from: '2026-10-01',
    to: '2026-10-05',
  });
});

test('text that is not saved yet is sent, and a missing date stops the form', async ({
  page,
}) => {
  await expectCleanHydration(page, '/date-form');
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
  });
});

test('a reset sends the default values again', async ({ page }) => {
  await expectCleanHydration(page, '/date-form');

  await field(page, 'Day').fill('3.4.2026');
  await field(page, 'Day').press('Enter');
  await field(page, 'Time').fill('9:05');
  await field(page, 'Time').press('Enter');

  await expect.poll(() => values(page)).toBe('2026-04-03 09:05  ');

  // Read in the same task as the reset.
  const right = await field(page, 'Day').evaluate((input: HTMLInputElement) => {
    input.form!.reset();
    return [...new FormData(input.form!).values()].join(' ');
  });

  expect(right).toBe('2026-10-20 14:30  ');
  await expect(field(page, 'Day')).toHaveValue('20.10.2026');
  await expect(field(page, 'Time')).toHaveValue('14:30');
  expect(await values(page)).toBe('2026-10-20 14:30  ');
});
