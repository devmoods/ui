import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// A LinkOverlay in a SmartTable cell makes the whole row a link, on the
// /tables page. Runs in Firefox and WebKit too, as the row holds the
// overlay, and positioned table rows are newer in some browsers.

const row = (page: Page, name: string) =>
  page.locator('#row-links tbody tr').filter({ hasText: name });

// Clicks the center of `locator` like a user, also when the overlay
// covers it. Playwright's own click refuses a covered element.
async function clickCenter(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = (await locator.boundingBox())!;
  await locator
    .page()
    .mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

// The text of the link, button or label a click at the center of
// `locator` would hit.
const hitAt = (locator: Locator) =>
  locator.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    return hit?.closest('a, button, label')?.textContent?.trim() ?? null;
  });

test('a click anywhere on a row opens its link', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  // The city cell has no link of its own.
  await clickCenter(row(page, 'Finn').getByRole('cell', { name: 'Bergen' }));
  await expect(page).toHaveURL(/#person-2$/);

  await clickCenter(row(page, 'Eva').getByRole('cell', { name: 'Oslo' }));
  await expect(page).toHaveURL(/#person-1$/);
});

test('the overlay covers its own row and nothing else', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  expect(await hitAt(row(page, 'Eva').getByRole('cell').nth(2))).toBe('Eva');
  expect(await hitAt(row(page, 'Finn').getByRole('cell').nth(2))).toBe('Finn');
  // Not the header, the pagination or the text after the table.
  expect(await hitAt(page.locator('#row-links thead th').nth(2))).toBe('City');
  expect(await hitAt(page.locator('#row-links-removed'))).toBeNull();
});

test('the checkbox and the button in a row keep working', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  await page.getByRole('button', { name: 'Remove Eva' }).click();
  await expect(page.locator('#row-links-removed')).toHaveText('Eva');

  const checkbox = page.getByRole('checkbox', {
    name: 'Select Finn',
    exact: true,
  });
  // The input is hidden. Its label is the box the user clicks.
  await checkbox.locator('xpath=..').click();
  await expect(checkbox).toBeChecked();

  // Neither opened a link.
  expect(new URL(page.url()).hash).toBe('');
  // The hidden input is not lifted above the overlay. Only absolute
  // elements are clipped, so a relative one would show.
  expect(await checkbox.evaluate((el) => getComputedStyle(el).position)).toBe(
    'absolute',
  );
});

test('the link is one tab stop per row, with a focus ring', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Safari, and so WebKit, does not Tab to links by default',
  );
  await expectCleanHydration(page, '/tables');

  const link = page.getByRole('link', { name: 'Eva' });
  await page.getByRole('checkbox', { name: 'Select Eva', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  const ring = await link.evaluate(
    (el) => getComputedStyle(el, '::after').boxShadow,
  );
  expect(ring).not.toBe('none');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Remove Eva' })).toBeFocused();
});
