import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  // Safari on iOS does not focus a button on a tap. Do the same here, so
  // the views are focused by the stack, not by the tap.
  await page.addInitScript(() =>
    document.addEventListener('mousedown', (e) => e.preventDefault(), true),
  );
  await expectCleanHydration(page, '/navigation-stack-focus');
});

test('a nested view focused again after a tap has no ring until a key', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open item' }).tap();
  const item = page
    .getByTestId('inner')
    .locator(':scope > :last-child > [tabindex]');
  await expect(item).toBeFocused();
  await item.getByRole('button', { name: 'Show preview' }).tap();
  const back = page.getByText('Back', { exact: true });
  await back.tap();
  await expect(back).toHaveCount(0);
  await expect(item).toBeFocused();
  await expect(item).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('ArrowDown');
  await expect(item).toHaveCSS('outline-style', 'solid');

  // Tapping empty space leaves focus on this view.
  await item.tap();
  await expect(item).toBeFocused();
  await expect(item).toHaveCSS('outline-style', 'none');
});
