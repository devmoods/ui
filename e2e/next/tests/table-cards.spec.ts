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
    const own = page.locator('#own-plain');
    const zoe = own.locator('tbody > tr').filter({ hasText: 'Zoe' });
    const name = await box(zoe.getByRole('rowheader'));
    const city = zoe.locator('td').first();

    expect((await box(city)).y).toBeGreaterThanOrEqual(
      name.y + name.height - 1,
    );
    expect(await label(city)).toContain('City');

    // Headers without a sort are hidden, also a sticky one, out of the
    // flow, so they take no room in the row of sort buttons.
    for (const text of ['Name', 'City']) {
      const header = own.getByRole('columnheader', { name: text });

      expect((await box(header)).width).toBeLessThanOrEqual(1);
      expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe(
        'absolute',
      );
    }
  });

  test('a long row header wraps in the card', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const long = page
      .locator('#own-plain tbody > tr')
      .filter({ hasText: 'Maximiliana' });
    const card = await box(long);
    const title = long.getByRole('rowheader');
    const titleBox = await box(title);

    expect(titleBox.width).toBeLessThanOrEqual(card.width);

    // All the text is inside the cell, on more than one line.
    const text = await title.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const { width, height } = range.getBoundingClientRect();
      return { width, height, scroll: el.scrollWidth - el.clientWidth };
    });

    expect(text.scroll).toBeLessThanOrEqual(0);
    expect(text.width).toBeLessThanOrEqual(titleBox.width);
    expect(text.height).toBeGreaterThan(30);

    const city = await box(long.locator('td').first());

    expect(city.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
  });

  test('a tap on a card does not sort by a sticky header', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const own = page.locator('#own-sortable');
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

  test('a long sort header wraps, and fits the screen', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const headers = page.locator('#headers');
    const sort = headers.getByRole('button', { name: /Amount credited/ });
    const th = sort.locator('xpath=..');
    const container = await box(headers.locator('xpath=..'));
    const thBox = await box(th);

    expect(thBox.x + thBox.width).toBeLessThanOrEqual(
      container.x + container.width + 1,
    );
    // The label wraps inside the button, nothing is cut.
    expect(thBox.height).toBeGreaterThan(50);
    expect(
      await th.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);
    expect(
      await headers
        .locator('xpath=..')
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);

    await sort.tap();

    await expect(th).toHaveAttribute('aria-sort', 'ascending');
  });

  test('a button in a header without a sort can be seen and used', async ({
    page,
    browserName,
  }) => {
    await expectCleanHydration(page, '/table-cards');
    const headers = page.locator('#headers');
    const pick = headers.getByRole('button', { name: /Pick all/ });
    // The keyboard reaches it from the sort button before it. Safari does
    // not Tab to buttons by default.
    if (browserName === 'webkit') {
      await pick.focus();
    } else {
      await headers.getByRole('button', { name: /Amount credited/ }).focus();
      await page.keyboard.press('Tab');
    }

    await expect(pick).toBeFocused();

    const pickBox = await box(pick);

    expect(pickBox.width).toBeGreaterThan(40);
    expect(pickBox.height).toBeGreaterThan(20);
    // The column's 10% width does not squeeze the label.
    expect(
      await pick.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);

    await page.keyboard.press('Enter');

    await expect(pick).toHaveText('Pick all (1)');

    await pick.tap();

    await expect(pick).toHaveText('Pick all (2)');
  });

  test('a field in a header gets the tap, not the next sort button', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/table-cards');
    const headers = page.locator('#headers');
    const filter = headers.getByRole('textbox', { name: 'Filter city' });
    const header = filter.locator('xpath=..');
    await header.scrollIntoViewIfNeeded();
    const field = await box(filter);
    const headerBox = await box(header);

    // The header holds the whole field, not 30% of the row.
    expect(headerBox.x + headerBox.width).toBeGreaterThanOrEqual(
      field.x + field.width - 1,
    );

    await page.touchscreen.tap(
      field.x + field.width - 5,
      field.y + field.height / 2,
    );

    await expect(filter).toBeFocused();

    const sortTh = headers
      .getByRole('button', { name: /Amount credited/ })
      .locator('xpath=..');

    await expect(sortTh).not.toHaveAttribute('aria-sort');
  });

  test('a focusable header is not hidden', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const own = page.locator('#own-sortable');
    const notes = own.getByRole('columnheader', { name: 'Notes' });
    await own.getByRole('button', { name: 'Name' }).focus();
    await page.keyboard.press('Tab');

    await expect(notes).toBeFocused();

    const notesBox = await box(notes);

    expect(notesBox.width).toBeGreaterThan(20);
    expect(await notes.evaluate((el) => getComputedStyle(el).clipPath)).toBe(
      'none',
    );
  });

  test('without :has(), header controls and text show', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    // Like a browser without :has(), which drops these rules.
    await page.evaluate(() => {
      for (const sheet of document.styleSheets) {
        const rules = sheet.cssRules;

        for (let i = rules.length - 1; i >= 0; i--) {
          const text = (rules[i] as CSSStyleRule).selectorText ?? '';
          if (text.includes('thead') && text.includes(':has(')) {
            sheet.deleteRule(i);
          }
        }
      }
    });
    const pick = page
      .locator('#headers')
      .getByRole('button', { name: /Pick all/ });
    await pick.focus();

    expect((await box(pick)).width).toBeGreaterThan(40);
    expect(
      await pick
        .locator('xpath=..')
        .evaluate((el) => getComputedStyle(el).clipPath),
    ).toBe('none');

    const city = page
      .locator('#own-plain')
      .getByRole('columnheader', { name: 'City' });

    expect((await box(city)).width).toBeGreaterThan(20);
  });

  test('a long empty state wraps', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const empty = page.locator('#empty');
    const container = empty.locator('xpath=..');

    expect(
      await container.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);

    const message = await box(empty.getByText(/Sorry, no orders/));

    expect(message.height).toBeGreaterThan(30);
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

  test('a card with only a linked title is 44px high', async ({ page }) => {
    await expectCleanHydration(page, '/table-cards');
    const card = page.locator('#links-one > tbody > tr').first();

    expect((await box(card)).height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('on a desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('sticky headers stick with their cells in the table layout', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/table-cards');
    for (const id of ['own-sortable', 'own-plain']) {
      const table = page.locator(`#${id}`);
      const container = table.locator('xpath=..');
      const scrolled = await container.evaluate((el) => {
        el.scrollLeft = 160;
        return el.scrollLeft;
      });

      expect(scrolled).toBe(160);

      const header = table.getByRole('columnheader', { name: 'Name' });
      const cell = table.getByRole('rowheader', { name: 'Zoe' });
      const headerBox = await box(header);

      expect(Math.abs(headerBox.x - (await box(cell)).x)).toBeLessThan(1);
      expect(Math.abs(headerBox.x - (await box(container)).x)).toBeLessThan(1);
      expect(
        await header.evaluate((el) => getComputedStyle(el).backgroundColor),
      ).not.toBe('rgba(0, 0, 0, 0)');
    }
  });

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
