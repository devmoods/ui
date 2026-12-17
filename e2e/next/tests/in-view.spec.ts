// jsdom has no IntersectionObserver, so useInView.spec.tsx uses a mock.
// This checks the hook with the real one, after server rendering.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('useInView follows a real element in and out of view', async ({
  page,
}) => {
  await expectCleanHydration(page, '/in-view');
  const lazy = page.locator('#lazy-state');
  const live = page.locator('#live-state');

  // The browser measures the elements after hydration: both are far below.
  await expect(live).toHaveText('false 0');
  await expect(lazy).toHaveText('false');

  await page.locator('#live').scrollIntoViewIfNeeded();
  await expect(live).toHaveText('true 1');
  await expect(lazy).toHaveText('true');

  // Back to the top: the one with `once` stays in view.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(live).toHaveText('false 0');
  await expect(lazy).toHaveText('true');
});
