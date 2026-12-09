// The Loader is a live region. Screen readers read a change inside a
// region they already know, so the status must be visible from the start,
// and only its content waits for the delay. jsdom can not see the CSS.
import { expect, test } from '@playwright/test';

import { watchErrors } from './helpers';

test('a Loader is a status at once, and shows its content after the delay', async ({
  page,
}) => {
  // Not expectCleanHydration: it waits for a quiet network, which takes
  // time from the 1 second checks below.
  const errors = watchErrors(page);
  await page.goto('/loader');
  const status = page.getByRole('status', { name: 'Loading' });
  const child = page.locator('#loader-child');

  // Short timeouts: the content shows after 5 seconds, and an assertion
  // that waits for it would pass with a hidden status too.
  await expect(status).toBeVisible({ timeout: 1000 });
  await expect(child).toBeHidden({ timeout: 1000 });

  // After the delay, with "Loading" in the status.
  await expect(child).toBeVisible({ timeout: 15_000 });
  await expect(status).toHaveText('LoadingSpinner');
  // The text from the effect does not break hydration.
  expect(errors).toEqual([]);
});
