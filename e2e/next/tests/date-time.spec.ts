// DateTimePicker: its layout, and a form that sends it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const group = (page: Page, name = 'Meeting') =>
  page.getByRole('group', { name });

const dateField = (field: Locator) =>
  field.getByRole('combobox', { name: 'Date' });

const timeField = (field: Locator) =>
  field.getByRole('combobox', { name: 'Time' });

const clearButton = (field: Locator) =>
  field.getByRole('button', { name: 'Clear date and time' });

// The box with the border, around the text and the icon.
const boxOf = async (input: Locator) =>
  (await input.locator('xpath=..').boundingBox())!;

test('the field is not higher than a DatePicker next to it in a dense theme', async ({
  page,
}) => {
  await expectCleanHydration(page, '/date-time');
  const day = await boxOf(page.getByRole('combobox', { name: 'Day' }));
  const field = (await group(page, 'Dense').boundingBox())!;

  expect(field.height).toBeCloseTo(day.height, 0);
});

test.describe('when the clocks change in Oslo', () => {
  test.use({ timezoneId: 'Europe/Oslo' });

  const fill = async (page: Page, name: string, date: string, time: string) => {
    const field = page.getByRole('group', { name, exact: true });
    await dateField(field).fill(date);
    await dateField(field).press('Enter');
    await timeField(field).fill(time);
    await timeField(field).press('Enter');
    return field;
  };

  test('a time that comes twice is the first one, or the one after min', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/date-time');
    const moment = page.getByLabel('Moment');

    await fill(page, 'Night', '25.10.2026', '02:30');

    await expect(moment).toHaveText('2026-10-25T00:30:00.000Z');

    // Empty the shared value first, as the same date and time is no change.
    await fill(page, 'Night', '', '');

    await expect(moment).toHaveText('null');

    await fill(page, 'Late night', '25.10.2026', '02:30');

    await expect(moment).toHaveText('2026-10-25T01:30:00.000Z');
  });

  // The clock shows 02:45 for `min` in the first and 02:15 for `max` in the
  // second, but the other times in that hour come after and before them too.
  for (const { name, time, moment } of [
    {
      name: 'From the first 02:45',
      time: '02:15',
      moment: '2026-10-25T01:15:00.000Z',
    },
    {
      name: 'To the second 02:15',
      time: '02:45',
      moment: '2026-10-25T00:45:00.000Z',
    },
  ]) {
    for (const order of ['date', 'time']) {
      test(`${name} has ${time}, with the ${order} first`, async ({ page }) => {
        await expectCleanHydration(page, '/date-time');
        const field = page.getByRole('group', { name, exact: true });
        const steps = [
          [dateField(field), '25.10.2026'],
          [timeField(field), time],
        ] as const;

        for (const [input, text] of order === 'date'
          ? steps
          : [steps[1], steps[0]]) {
          await input.fill(text);
          await input.press('Enter');
        }

        await expect(page.getByLabel('Moment')).toHaveText(moment);
      });
    }
  }

  test('a time that does not exist is not moved to another time', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/date-time');

    const field = await fill(page, 'Night', '28.03.2027', '02:30');

    await expect(timeField(field)).toHaveValue('02:30');
    await expect(dateField(field)).toHaveValue('');
    await expect(page.getByLabel('Moment')).toHaveText('null');
  });
});

// Without moving focus, like a keyboard shortcut.
const send = (page: Page) =>
  dateField(group(page)).evaluate((input: HTMLInputElement) =>
    input.form!.requestSubmit(),
  );

// A click in the popup moves focus there, but does not choose anything.
const clickHour = (page: Page) =>
  page
    .getByRole('dialog')
    .getByRole('option', { name: '18', exact: true })
    .first()
    .click();

const clickNextMonth = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Next month' }).click();

test('a form sent from the keyboard has the time that was just typed', async ({
  page,
}) => {
  await expectCleanHydration(page, '/date-time');
  const field = group(page);
  const sent = page.getByLabel('Sent');

  await dateField(field).fill('21.10.2026');
  await send(page);

  await expect(timeField(field)).toBeFocused();
  await expect(sent).toHaveText('');

  await timeField(field).fill('15:00');
  await send(page);

  await expect(sent).toHaveText('2026-10-21T15:00');

  // Also when a saved time is changed.
  await timeField(field).fill('17:00');
  await send(page);

  await expect(sent).toHaveText('2026-10-21T17:00');
});

test('a form sent with focus in a popup has the text that was just typed', async ({
  page,
}) => {
  await expectCleanHydration(page, '/date-time');
  const field = group(page);
  const sent = page.getByLabel('Sent');

  await dateField(field).fill('21.10.2026');
  await dateField(field).press('Enter');
  await timeField(field).fill('15:00');
  await clickHour(page);
  await send(page);

  await expect(sent).toHaveText('2026-10-21T15:00');

  await page.keyboard.press('Escape');
  await timeField(field).click();
  await timeField(field).fill('17:00');
  await clickHour(page);
  await send(page);

  await expect(sent).toHaveText('2026-10-21T17:00');

  await page.keyboard.press('Escape');
  await dateField(field).click();
  await dateField(field).fill('22.10.2026');
  await clickNextMonth(page);
  await send(page);

  await expect(sent).toHaveText('2026-10-22T17:00');
});

test('the clear button drops typed text after a click in a popup', async ({
  page,
}) => {
  await expectCleanHydration(page, '/date-time');
  const field = group(page);
  const changes = page.getByLabel('Changes');

  await dateField(field).fill('21.10.2026');
  await dateField(field).press('Enter');
  await timeField(field).fill('15:00');
  await clickHour(page);
  await clearButton(field).click();

  await expect(dateField(field)).toHaveValue('');
  await expect(timeField(field)).toHaveValue('');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(changes).toHaveText('');

  await dateField(field).fill('21.10.2026');
  await dateField(field).press('Enter');
  await timeField(field).fill('15:00');
  await timeField(field).press('Enter');
  await dateField(field).fill('22.10.2026');
  await clickNextMonth(page);
  await clearButton(field).click();

  await expect(dateField(field)).toHaveValue('');
  await expect(changes).toHaveText('21. 15, null');
});

test.describe('on a phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test('shows the date and time side by side, and under each other when there is no room', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/date-time');
    const field = group(page);
    const date = await boxOf(dateField(field));
    const time = await boxOf(timeField(field));

    expect(time.y).toBeCloseTo(date.y);
    expect(time.height).toBeCloseTo(date.height);
    expect(time.x).toBeGreaterThan(date.x + date.width);

    await page.setViewportSize({ width: 320, height: 844 });

    await expect
      .poll(async () => (await boxOf(timeField(field))).y)
      .toBeGreaterThan((await boxOf(dateField(field))).y + 40);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  });

  test('shows the whole date and time when they are side by side', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/date-time');
    const field = group(page, 'Saved');

    for (const input of [dateField(field), timeField(field)]) {
      expect(
        await input.evaluate(
          (element) => element.scrollWidth <= element.clientWidth,
        ),
      ).toBe(true);
    }
  });

  test('a form sends the date and time that were tapped, and not only a date', async ({
    page,
  }) => {
    await page.clock.setFixedTime('2026-10-19T12:00:00Z');
    await expectCleanHydration(page, '/date-time');
    const field = group(page);
    const save = page.getByRole('button', { name: 'Save' });
    const sent = page.getByLabel('Sent');

    await field.getByRole('button', { name: 'Choose date' }).tap();
    await page.getByRole('gridcell', { name: / 20\. / }).tap();

    await expect(dateField(field)).toHaveValue('20.10.2026');

    await save.tap();

    // The browser stops the form and moves to the missing time, which opens
    // the list of times.
    await expect(timeField(field)).toBeFocused();
    await expect(sent).toHaveText('');

    // It starts at the first time on the first day, the one in `min`.
    await page.getByRole('dialog').getByRole('button', { name: 'OK' }).tap();

    await expect(timeField(field)).toHaveValue('14:30');

    await save.tap();

    await expect(sent).toHaveText('2026-10-20T14:30');
  });

  // Safari can leave focus in the field when the button is tapped.
  test('a tap on the clear button also drops typed text', async ({ page }) => {
    await expectCleanHydration(page, '/date-time');
    const field = group(page);
    await timeField(field).fill('15:00');
    await dateField(field).fill('21.10.2026');

    await clearButton(field).tap();

    await expect(dateField(field)).toHaveValue('');
    await expect(timeField(field)).toHaveValue('');
  });

  test('a finger hits the clear button and the clock next to it', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/date-time');
    for (const name of ['Meeting', 'Dense']) {
      const field = group(page, name);
      const clear = (await clearButton(field).boundingBox())!;

      expect(clear.width).toBeGreaterThanOrEqual(43.9);
      expect(clear.height).toBeGreaterThanOrEqual(43.9);

      await field.getByRole('button', { name: 'Choose time' }).tap();

      await expect(page.getByRole('dialog')).toBeVisible();

      await page.keyboard.press('Escape');

      await expect(page.getByRole('dialog')).toBeHidden();
    }
  });
});
