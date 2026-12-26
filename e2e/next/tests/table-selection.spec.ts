import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// Row selection in SmartTable, on the /tables page. Runs in Firefox and
// WebKit too, as browsers differ in how a click on a label with Shift held
// reaches the checkbox.

// The box the user clicks: the input is hidden, its label is the box.
const box = (page: Page, name: string) =>
  page
    .getByRole('checkbox', { name: `Select ${name}`, exact: true })
    .locator('xpath=..');

const checked = (page: Page) =>
  page
    .locator('#selection tbody tr')
    .evaluateAll((rows) =>
      rows
        .filter((row) => row.querySelector('input')!.checked)
        .map((row) => (row as HTMLTableRowElement).cells[1].textContent),
    );

test('Shift and a click on a row box selects the rows between', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');

  await box(page, 'Anna').click();
  await page.locator('#selection').evaluate((table) => {
    table.addEventListener('click', (event) => event.preventDefault(), {
      capture: true,
      once: true,
    });
  });
  await box(page, 'Cato').click({ modifiers: ['Shift'] });

  expect(await checked(page)).toEqual(['Anna']);

  await box(page, 'Cato').click({ modifiers: ['Shift'] });

  await expect.poll(() => checked(page)).toEqual(['Anna', 'Bo', 'Cato']);

  // Unselects the range from the last click.
  await box(page, 'Bo').click({ modifiers: ['Shift'] });

  await expect.poll(() => checked(page)).toEqual(['Anna']);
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
