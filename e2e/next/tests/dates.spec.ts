// Calendar and DateRangeCalendar, with the server in Pacific/Kiritimati
// (see playwright.config.ts).
//
// React in production does not report attributes that differ between the
// server and the browser, and does not fix them. So a wrong `data-date` is
// found by using the calendar, not by a hydration error.
import { expect, test } from '@playwright/test';

import { expectCleanHydration, knownBug } from './helpers';

import { serverTimeZone } from '../playwright.config';

test('calendars hydrate in the time zone of the server', async ({ page }) => {
  await expectCleanHydration(page, '/dates');
});

test.describe('in Europe/Oslo', () => {
  test.use({ timezoneId: 'Europe/Oslo' });

  test('arrow keys move between days after hydration (#20)', async ({
    page,
  }) => {
    knownBug(20);
    // Put the browser on the same day as the server. On another day the
    // "today" text differs, React throws #418 and renders again on the
    // client, which hides the bug.
    const serverDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: serverTimeZone,
    }).format(new Date());
    // 10:00 UTC is 11:00 or 12:00 in Oslo.
    await page.clock.setFixedTime(`${serverDay}T10:00:00Z`);
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const calendar = page.getByRole('grid').first();
    // The 15th, so the next day is in the same month.
    await calendar.getByRole('gridcell', { name: /^15\./ }).click();
    await page.keyboard.press('ArrowRight');
    await expect(
      calendar.getByRole('gridcell', { name: /^16\./ }),
    ).toBeFocused();
  });
});

test.describe('in Pacific/Pago_Pago', () => {
  // 25 hours behind the server, so always on another day.
  test.use({ timezoneId: 'Pacific/Pago_Pago' });

  test('calendars hydrate when the browser is on another day (#20)', async ({
    page,
  }) => {
    knownBug(20);
    await expectCleanHydration(page, '/dates');
  });
});

test('a prerendered calendar hydrates on a later day (#20)', async ({
  page,
}) => {
  knownBug(20);
  // The page was rendered by `next build`. Open it two days later.
  await page.clock.setFixedTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
  await expectCleanHydration(page, '/dates-static');
});

test('a prerendered calendar hydrates on the same day', async ({ page }) => {
  await expectCleanHydration(page, '/dates-static');
});
