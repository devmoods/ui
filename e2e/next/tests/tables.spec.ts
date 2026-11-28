import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration, waitForHydration } from './helpers';

import manifest from '../examples/manifest.json' with { type: 'json' };

const ordersPath = manifest.find((e) => e.names.includes('Orders'))!.path;

test('the Orders example in llms.txt shows the orders', async ({ page }) => {
  await expectCleanHydration(page, ordersPath);

  await expect(page.getByRole('cell', { name: 'Kari Nordmann' })).toBeVisible();
});

test('the Orders example in llms.txt shows an error when the API fails', async ({
  page,
}) => {
  await page.route('**/api/orders?*', (route) =>
    route.fulfill({ status: 500, json: { detail: 'Server error' } }),
  );
  await page.goto(ordersPath);
  await waitForHydration(page);

  await expect(page.getByText('Could not load the orders')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});

const names = (page: Page, id: string) =>
  page.locator(`#${id} tbody td`).allTextContents();

test('sorted tables hydrate with the same order as the server', async ({
  page,
}) => {
  // The browser is nb-NO (see playwright.config.ts). The server sorts too.
  await expectCleanHydration(page, '/tables');

  expect(await names(page, 'no-locale')).toEqual(['Åse', 'Zoe']);
  expect(await names(page, 'nb')).toEqual(['Zoe', 'Åse']);
});

async function clickCenter(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('a sort button in a plain table only covers its own header', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');
  const sort = page.locator('#plain-sort');
  const outside = page.locator('#outside');

  await clickCenter(page, page.locator('#plain-name'));
  await expect(sort).toHaveText('name');

  await clickCenter(page, page.locator('#plain-age'));
  await expect(sort).toHaveText('age');

  await clickCenter(page, outside);
  await expect(outside).toHaveText('Outside (1)');
  await expect(sort).toHaveText('age');
});
