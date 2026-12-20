// `layout` on Table and SmartTable, on the /table-cards page: rows as cards
// on a phone, a table on a desktop. jsdom has no layout. Runs in Firefox
// and WebKit too, as the cards are made in CSS only.
import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const box = async (locator: Locator) => (await locator.boundingBox())!;

const row = (page: Page, name: string) =>
  page.locator('#responsive > tbody > tr').filter({ hasText: name });

// The label before the value, from `data-label`.
const label = (cell: Locator) =>
  cell.evaluate((el) => getComputedStyle(el, '::before').content);

// The box of the text in a cell, without the label and the padding.
const textBox = (cell: Locator) =>
  cell.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, right } = range.getBoundingClientRect();
    const { left: cellLeft, right: cellRight } = el.getBoundingClientRect();
    return { left, right, cellLeft, cellRight };
  });

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

  test('each row is a card with a title and labeled values', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/table-cards');
    const zoe = row(page, 'Zoe');
    const [check, name, city, age, actions] = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => box(zoe.locator(`td:nth-child(${n})`))),
    );
    const card = await box(zoe);

    // The name is the title, with the checkbox next to it.
    expect(Math.abs(check.y - name.y)).toBeLessThan(2);
    expect(check.x).toBeGreaterThan(name.x + name.width - 1);
    // The other cells fill the card, one below the other.
    for (const [above, cell] of [
      [name, city],
      [city, age],
      [age, actions],
    ]) {
      expect(cell.y).toBeGreaterThanOrEqual(above.y + above.height - 1);
      expect(cell.width).toBeGreaterThan(card.width - 4);
    }

    // A label on the left, the value on the right. The title and the
    // column without a text header get no label.
    const cityCell = zoe.locator('td:nth-child(3)');
    expect(await label(cityCell)).toContain('City');
    expect(await label(zoe.locator('td:nth-child(2)'))).toBe('none');
    expect(await label(zoe.locator('td:nth-child(5)'))).toBe('none');
    const cityText = await textBox(cityCell);
    expect(cityText.cellRight - cityText.right).toBeLessThan(24);
    expect(cityText.left - cityText.cellLeft).toBeGreaterThan(40);

    // Cards sit below each other, with a gap.
    const next = await box(row(page, 'Åse'));
    expect(next.y).toBeGreaterThan(card.y + card.height);

    // Nothing scrolls sideways.
    const overflow = await page
      .locator('#responsive')
      .evaluate(
        (el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth,
      );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('the headers are sort buttons above the cards', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const sortAge = page
      .locator('#responsive')
      .getByRole('button', { name: 'Age', exact: true });
    const first = await box(row(page, 'Zoe'));
    expect((await box(sortAge)).y).toBeLessThan(first.y);

    await sortAge.tap();
    await expect(
      page.locator('#responsive > tbody > tr').first(),
    ).toContainText('Bo');

    // Headers without a sort are only for screen readers.
    const city = page
      .locator('#responsive')
      .getByRole('columnheader', { name: 'City' });
    expect((await box(city)).width).toBeLessThanOrEqual(1);
  });

  test('screen readers read the value, not the label', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    await expect(
      page
        .locator('#responsive')
        .getByRole('cell', { name: 'Oslo', exact: true }),
    ).toHaveCount(1);
    await expect(
      page
        .locator('#responsive')
        .getByRole('cell', { name: '30', exact: true }),
    ).toHaveCount(1);
  });

  test('a Table with its own markup shows cards', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const zoe = page.locator('#own-markup > tbody > tr').first();
    const name = await box(zoe.locator('td').first());
    const city = zoe.locator('td').nth(1);
    expect((await box(city)).y).toBeGreaterThanOrEqual(
      name.y + name.height - 1,
    );
    expect(await label(city)).toContain('City');
    // A sticky header without a sort is hidden too, out of the flow, so
    // it takes no room in the row of sort buttons.
    const own = page.locator('#own-markup');
    const cityHeader = own.getByRole('columnheader', { name: 'City' });
    expect((await box(cityHeader)).width).toBeLessThanOrEqual(1);
    expect(
      await cityHeader.evaluate((el) => getComputedStyle(el).position),
    ).toBe('absolute');
  });

  test('a tap on a card does not sort by a sticky header', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const own = page.locator('#own-markup');
    const sortName = own.getByRole('button', { name: 'Name' });
    // The sort button covers its header, not the table.
    expect((await box(sortName.locator('xpath=..'))).height).toBeLessThan(60);

    await own.getByRole('cell', { name: 'Bergen' }).tap();
    await expect(sortName.locator('xpath=..')).not.toHaveAttribute('aria-sort');

    await sortName.tap();
    await expect(sortName.locator('xpath=..')).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });
});

test.describe('on a phone with touch', () => {
  test.skip(
    ({ browserName }) => browserName === 'firefox',
    'Firefox has no mobile emulation',
  );
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test('a card with a link is not cut to the height of a row', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/table-cards');
    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    ).toBe(true);
    const zoe = page.locator('#links > tbody > tr').first();
    const card = await box(zoe);
    const age = await box(zoe.locator('td').last());
    expect(card.height).toBeGreaterThan(80);
    expect(age.y + age.height).toBeLessThanOrEqual(card.y + card.height + 1);

    // A tap on a value opens the link of the card.
    // At the spot, as the cells let taps through to the link.
    await zoe.scrollIntoViewIfNeeded();
    const oslo = await box(zoe.getByRole('cell', { name: 'Oslo' }));
    await page.touchscreen.tap(
      oslo.x + oslo.width / 2,
      oslo.y + oslo.height / 2,
    );
    await expect(page).toHaveURL(/#person-1$/);
  });
});

test.describe('on a desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('rows are table rows', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const zoe = row(page, 'Zoe');
    const cells = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => box(zoe.locator(`td:nth-child(${n})`))),
    );
    for (const cell of cells) {
      expect(Math.abs(cell.y - cells[0].y)).toBeLessThan(1);
    }
    // The widths from the columns are used.
    const table = await box(page.locator('#responsive'));
    expect(cells[2].width / table.width).toBeCloseTo(0.3, 1);
    expect(await label(zoe.locator('td:nth-child(3)'))).toBe('none');
    // The header is a row too, with every header.
    const city = page
      .locator('#responsive')
      .getByRole('columnheader', { name: 'City' });
    expect((await box(city)).width).toBeGreaterThan(100);
    expect(
      await zoe
        .locator('td:nth-child(4)')
        .evaluate((el) => getComputedStyle(el).textAlign),
    ).toBe('right');
  });
});
