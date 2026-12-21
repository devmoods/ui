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

test('useInView counts 70px of 100px as in view at threshold 0.7', async ({
  page,
}) => {
  // The browser stores 0.7 as a float just under 0.7, and gives that
  // ratio. Compared with 0.7 itself, the box would never count.
  await expectCleanHydration(page, '/in-view');
  const edge = page.locator('#edge-state');

  await expect(edge).toHaveText('false');

  await page.evaluate(() => {
    const box = document.getElementById('edge')!;
    const top = box.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + 70 - window.innerHeight);
  });

  await expect(edge).toHaveText('true');
});
