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

test('a grouped popover is centered when its button is hidden', async ({
  page,
}) => {
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true }).nth(1);
  await more.scrollIntoViewIfNeeded();
  await more.click();
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });

  await expect(sheet).toBeVisible();

  // No resize of the window: only the button changes.
  await more.evaluate((el) => {
    el.style.display = 'none';
  });

  await expect
    .poll(async () => {
      const box = (await sheet.boundingBox())!;
      return Math.round(box.x + box.width / 2);
    })
    .toBe(640);
});

test('a grouped popover follows its button when content moves it', async ({
  page,
}) => {
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true }).nth(1);
  await more.scrollIntoViewIfNeeded();
  await more.click();
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });

  await expect(sheet).toBeVisible();

  // Like content that loads next to it: no resize, scroll, size change or
  // font load.
  await page.evaluate(() => document.fonts.ready);
  await more.evaluate((el) => {
    el.style.marginLeft = '200px';
  });

  await expect
    .poll(async () => {
      const button = (await more.boundingBox())!;
      const box = (await sheet.boundingBox())!;
      return Math.round(
        Math.abs(box.x + box.width / 2 - (button.x + button.width / 2)),
      );
    })
    .toBe(0);
});

test('a grouped popover in a short window lets a pointer reach every action', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 140 });
  await page.goto('/components/ActionSheet');
  // The Storybook header covers most of this window, so the story is set
  // up with the keyboard. The sheet is then used with the pointer.
  await page.getByRole('switch', { name: 'Show search' }).nth(1).focus();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'More', exact: true }).nth(1).focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });

  await expect(sheet).toBeVisible();

  const box = (await sheet.boundingBox())!;

  expect(box.y + box.height).toBeLessThanOrEqual(140);

  // The title, message and Search fill the card, and the list starts below
  // it, so the card scrolls too. The wheel scrolls the card and the list
  // until the last action shows, and a click picks it.
  const remove = sheet.getByRole('button', { name: 'Delete' });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 10);

  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 200);
      // The pointer hits it, not something above it or the edge of the card.
      return remove.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return el.contains(hit);
      });
    })
    .toBe(true);

  const target = (await remove.boundingBox())!;
  await page.mouse.click(
    target.x + target.width / 2,
    target.y + target.height / 2,
  );

  await expect(
    page.getByRole('dialog', { name: 'Delete Summer trip?' }),
  ).toBeVisible();
});
