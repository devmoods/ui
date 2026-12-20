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

test.describe('in a Turkish browser', () => {
  test.use({ locale: 'tr-TR' });

  test('a search from the start finds the same rows as on the server', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/tables');

    // In Turkish, `I` in lower case is `ı`, so the browser's own language
    // would leave out Ira. The table uses the language of LocaleProvider.
    expect(
      await page.locator('#search tbody tr td:nth-child(2)').allTextContents(),
    ).toEqual(['Ira', 'Liv']);
    await expect(page.locator('#search tfoot')).toContainText('1 to 2 of 2');
  });
});

test('selecting a row does not tint the rows of a table inside it', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');
  const background = (locator: Locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundColor);
  const outerCell = page.locator(
    '#nested > tbody > tr:first-child > td:nth-child(2)',
  );
  const innerCell = page.locator('#inner-1 > tbody > tr > td').first();
  const before = await background(innerCell);
  const outerBefore = await background(outerCell);

  const checkbox = page.getByRole('checkbox', {
    name: 'Select Zoe',
    exact: true,
  });
  // The input is hidden. Its label is the box the user clicks.
  await checkbox.locator('xpath=..').click();
  await expect(checkbox).toBeChecked();
  // Away from the rows, so no hover color.
  await page.mouse.move(0, 0);

  await expect.poll(() => background(outerCell)).not.toBe(outerBefore);
  expect(await background(innerCell)).toBe(before);
});

async function clickCenter(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('a focused sort button shows an outline in forced colors', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await expectCleanHydration(page, '/tables');

  // Tab from the button before the table, so focus-visible applies.
  const name = page.locator('#plain-name button');
  await page.locator('#nb tfoot input').focus();
  for (let i = 0; i < 10; i++) {
    if (await name.evaluate((el) => el === document.activeElement)) {
      break;
    }
    await page.keyboard.press('Tab');
  }
  await expect(name).toBeFocused();

  const ring = await name.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {
      focusVisible: el.matches(':focus-visible'),
      style: style.outlineStyle,
      width: parseFloat(style.outlineWidth),
    };
  });
  expect(ring).toMatchObject({ focusVisible: true, style: 'solid' });
  expect(ring.width).toBeGreaterThan(0);
});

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
