import { expect, test } from '@playwright/test';

import { canaryThemes } from './helpers';

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Only on a larger screen');
  await canaryThemes[0].use(page);
});

test('the grouped look is a popover next to its button, like on an iPad', async ({
  page,
}) => {
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true }).nth(1);
  await more.scrollIntoViewIfNeeded();
  await more.click();
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Cancel' })).toHaveCount(0);

  // Below or above the button, centered on it. A font that loads late
  // moves the button, and the popover follows in the next frame.
  await expect
    .poll(async () => {
      const button = (await more.boundingBox())!;
      const box = (await sheet.boundingBox())!;
      return {
        nextToIt:
          box.y >= button.y + button.height || box.y + box.height <= button.y,
        offCenter: Math.round(
          Math.abs(box.x + box.width / 2 - (button.x + button.width / 2)),
        ),
      };
    })
    .toEqual({ nextToIt: true, offCenter: 0 });
  const box = (await sheet.boundingBox())!;
  // The page is not dimmed behind it.
  const backdrop = await sheet.evaluate(
    (el) => getComputedStyle(el.previousElementSibling!).backgroundColor,
  );
  expect(backdrop).toBe('rgba(0, 0, 0, 0)');

  // A click outside cancels and gives focus back to the button.
  await page.mouse.click(box.x + box.width + 100, box.y + 10);
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(more).toBeFocused();
});
