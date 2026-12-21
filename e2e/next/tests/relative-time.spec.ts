// RelativeTime on a page that `next build` rendered, in Norwegian from the
// LocaleProvider in the layout. The text from the server is as old as the
// build, and the browser must correct it.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// The page was rendered by `next build`. Read that time from its HTML, so the
// tests do not depend on how long ago the build ran.
async function builtAt(page: Page) {
  const html = await (await page.request.get('/relative-time-static')).text();
  return Date.parse(/id="built" datetime="([^"]+)"/i.exec(html)![1]);
}

test('a prerendered RelativeTime is corrected after hydration', async ({
  page,
}) => {
  // Open the page three hours after the build.
  await page.clock.setFixedTime((await builtAt(page)) + 3 * 60 * 60 * 1000);
  await expectCleanHydration(page, '/relative-time-static');

  const time = page.locator('#built');

  await expect(time).toHaveText('for 3 timer siden');
  // The full date is only added in the browser, so it does not differ from
  // the server.
  await expect(time).toHaveAttribute('title', /\d{4}/);
});

test.describe('in Pacific/Pago_Pago', () => {
  test.use({ timezoneId: 'Pacific/Pago_Pago' });

  test('hydrates in another time zone than the server', async ({ page }) => {
    const built = await builtAt(page);
    await page.clock.setFixedTime(built + 10_000);
    await expectCleanHydration(page, '/relative-time-static');

    const time = page.locator('#built');

    await expect(time).toHaveText('nå');

    // The full date is in the time zone of the browser. The server is 25
    // hours ahead, so its date would be another day.
    const expected = await page.evaluate(
      (instant) =>
        new Intl.DateTimeFormat('nb-NO', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Pacific/Pago_Pago',
        }).format(instant),
      built,
    );

    await expect(time).toHaveAttribute('title', expected);
  });

  test('a local time has the same dateTime as on the server', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/relative-time-static');

    await expect(page.locator('#local')).toHaveAttribute(
      'datetime',
      '2026-11-30T12:00:00.000',
    );
  });
});
