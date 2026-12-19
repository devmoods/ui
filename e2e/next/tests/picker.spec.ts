import { type Locator, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// A phone with touch, so the Picker opens in a sheet.
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

async function centerOf(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Safari on iPhone focuses an option on a tap, and sends mouse events after
// the touch. Ariakit then moved focus to the search field, which opened the
// keyboard. The sheet moved up over it, the list moved, and the tap only
// stopped the list. The theme picker in the storybook had this bug.
test('a tap on an option in a scrolled sheet chooses it, and leaves the search field alone', async ({
  page,
}) => {
  await expectCleanHydration(page, '/picker');
  const field = page.getByRole('combobox', { name: 'Option' });
  let point = await centerOf(field);
  await page.touchscreen.tap(point.x, point.y);
  const sheet = page.getByRole('dialog', { name: 'Option' });
  const list = sheet.getByRole('listbox');
  await expect(list).toBeVisible();
  const search = sheet.getByRole('combobox', { name: 'Search' });

  // The browser has no on-screen keyboard. The page moves the list when the
  // search field gets focus, like the keyboard does, and counts the times.
  await search.evaluate((input) => {
    const counter = window as unknown as { searchFocus: number };
    counter.searchFocus = 0;
    input.addEventListener('focus', () => {
      counter.searchFocus += 1;
      document.querySelector('[role="listbox"]')!.scrollTop -= 200;
    });
  });
  await expect(search).not.toBeFocused();

  const option = list.getByRole('option', { name: 'Option 30', exact: true });
  await option.evaluate((element) =>
    element.scrollIntoView({ block: 'center' }),
  );
  // A tap on a list that still moves only stops it.
  await page.waitForTimeout(300);
  point = await centerOf(option);
  await page.touchscreen.tap(point.x, point.y);

  await expect(sheet).toBeHidden();
  await expect(page.getByRole('status', { name: 'Chosen' })).toHaveText(
    'option-30',
  );
  expect(
    await page.evaluate(
      () => (window as unknown as { searchFocus: number }).searchFocus,
    ),
  ).toBe(0);
});
