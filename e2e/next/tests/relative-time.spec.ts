// RelativeTime on a page that `next build` rendered, in Norwegian from the
// LocaleProvider in the layout. The text from the server is as old as the
// build, and the browser must correct it.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('a prerendered RelativeTime is corrected after hydration', async ({
  page,
}) => {
  // Open the page three hours after the build.
  await page.clock.setFixedTime(Date.now() + 3 * 60 * 60 * 1000);
  await expectCleanHydration(page, '/relative-time-static');

  const time = page.locator('time');
  await expect(time).toHaveText('for 3 timer siden');
  // The full date is only added in the browser, so it does not differ from
  // the server.
  await expect(time).toHaveAttribute('title', /\d{4}/);
});

test.describe('in Pacific/Pago_Pago', () => {
  test.use({ timezoneId: 'Pacific/Pago_Pago' });

  test('hydrates in another time zone than the server', async ({ page }) => {
    await expectCleanHydration(page, '/relative-time-static');
    await expect(page.locator('time')).toHaveText('nå');
  });
});
