import { expect, test } from '@playwright/test';

test('an unavailable story does not block Home or other components', async ({
  page,
}) => {
  // Grouping needs the categories even when the stories have not loaded.
  await page.addInitScript(() =>
    localStorage.setItem('groupByCategory', 'true'),
  );
  let blocked = false;
  await page.route('**/Spreadsheet.stories-*.js', (route) => {
    blocked = true;
    return route.abort();
  });
  await page.goto('/');
  await expect(page.getByLabel('Search products')).toBeVisible();
  await expect(
    page.locator('li > span').filter({ hasText: /^forms$/i }),
  ).not.toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'forms' }).click();
  await expect(page.locator('main h1').first()).toHaveText('Forms');
  expect(blocked).toBe(false);

  await page.goto('/components/Spreadsheet');
  await expect(page.getByRole('alert')).toContainText(
    'Could not load Spreadsheet',
  );
  expect(blocked).toBe(true);
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.locator('main h1').first()).toHaveText('Spreadsheet');
});
