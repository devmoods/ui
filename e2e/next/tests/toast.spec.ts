// A mouse press on a toast that is let go outside it. Then the toast gets no
// pointerup, and moves after it have no button held (#202). jsdom can only
// fake this, so it is checked here in real browsers.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

/** Shows a toast, presses it and lets go 300px below it. */
async function pressAndLetGoOutside(page: Page) {
  await expectCleanHydration(page, '/toast');
  await page.getByRole('button', { name: 'Show a toast' }).click();

  // The element that is swiped: it has the inline touch-action.
  const toast = page
    .locator('[style*="touch-action"]', { hasText: 'Changes saved' })
    .last();

  await expect(toast).toBeVisible();

  // Wait for it to slide into place, so the press lands on it.
  await page.waitForTimeout(500);
  const box = (await toast.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 300, { steps: 5 });
  await page.mouse.up();
  return { toast, x, y };
}

test('a toast pressed and let go outside it still closes', async ({ page }) => {
  const { toast } = await pressAndLetGoOutside(page);

  // It closes after one second. Give it a few.
  await expect(toast).toBeHidden({ timeout: 5000 });
});

test('a toast does not follow the mouse after a press let go outside it', async ({
  page,
}) => {
  const { toast, x, y } = await pressAndLetGoOutside(page);

  // Back over the toast with no button held.
  await page.mouse.move(x - 150, y, { steps: 5 });

  await expect(toast).toHaveCSS('transform', 'none');
});
