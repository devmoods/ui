import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// A LinkOverlay in a table cell makes the whole row a link, on the /tables
// page. Runs in Firefox and WebKit too, as the row holds the overlay, and
// positioned table rows are newer in some browsers.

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

const hash = (page: Page) => new URL(page.url()).hash;

test('a click anywhere on a row opens its link', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  // The city cell has no link of its own.
  await clickCenter(row(page, 'Finn').getByRole('cell', { name: 'Bergen' }));

  await expect(page).toHaveURL(/#person-2$/);

  await clickCenter(row(page, 'Eva').getByRole('cell', { name: 'Oslo' }));

  await expect(page).toHaveURL(/#person-1$/);

  // The same in a Table with your own markup.
  await clickCenter(
    page.locator('#own-markup').getByRole('cell', { name: 'Skien' }),
  );

  await expect(page).toHaveURL(/#own-2$/);
});

test('the overlay covers its own row and nothing else', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  expect(await hitAt(row(page, 'Eva').getByRole('cell').nth(2))).toBe('Eva');
  expect(await hitAt(row(page, 'Finn').getByRole('cell').nth(2))).toBe('Finn');
  // Not the header, or the text after the table.
  expect(await hitAt(page.locator('#row-links thead th').nth(2))).toBe('City');
  expect(await hitAt(page.locator('#row-links-clicked'))).toBeNull();
});

test('a click on a plain Avatar opens the row link', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  // An Avatar is positioned. The overlay is still above it.
  const avatar = row(page, 'Eva').getByTestId('avatar');

  expect(await hitAt(avatar)).toBe('Eva');

  await clickCenter(avatar);

  await expect(page).toHaveURL(/#person-1$/);
});

test('the checkbox and the buttons in a row keep working', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  await page.getByRole('button', { name: 'Remove Eva' }).click();
  await page.getByRole('button', { name: 'Message Eva' }).click();

  await expect(page.locator('#row-links-clicked')).toHaveText(
    'Eva,message Eva',
  );

  const checkbox = page.getByRole('checkbox', {
    name: 'Select Finn',
    exact: true,
  });
  // The input is hidden. Its label is the box the user clicks.
  await checkbox.locator('xpath=..').click();

  await expect(checkbox).toBeChecked();

  // None of them opened a link.
  expect(hash(page)).toBe('');
  // The hidden input is not lifted above the overlay. Only absolute
  // elements are clipped, so a relative one would show.
  expect(await checkbox.evaluate((el) => getComputedStyle(el).position)).toBe(
    'absolute',
  );
});

for (const [where, label, name] of [
  ['a row with a link', 'Status of Eva', 'status-1'],
  ['a row with a linked Card', 'Status of the card row', 'status-card'],
  ['a table inside a Card', 'Status of Kim', 'status-team-1'],
]) {
  test(`the clear button of a Picker in ${where} stays in the field`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/tables');

    const field = page.getByRole('combobox', { name: label });
    const picker = field.locator('xpath=..');
    const clear = picker.getByRole('button', { name: 'Clear' });
    await clear.scrollIntoViewIfNeeded();
    const outer = (await picker.boundingBox())!;
    const inner = (await clear.boundingBox())!;

    expect(inner.x).toBeGreaterThanOrEqual(outer.x);
    expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);

    await clear.click();

    await expect(page.locator(`select[name="${name}"]`)).toHaveValue('');
    expect(hash(page)).toBe('');
  });
}

test('a SegmentedControl and a Select in a row keep working', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');

  // Playwright's click waits until nothing covers the segment.
  await row(page, 'Eva').getByText('Grid').click();

  await expect(
    row(page, 'Eva').getByRole('radio', { name: 'Grid' }),
  ).toBeChecked();

  const select = page.getByRole('combobox', { name: 'Size of Eva' });
  await select.focus();
  await clickCenter(select);

  await expect(select).toBeFocused();

  await page.keyboard.press('Escape');

  expect(hash(page)).toBe('');

  // The arrow of the Select is drawn above the select.
  const arrowOnTop = await select.evaluate((el) => {
    const arrow = el.parentElement!.querySelector<HTMLElement>(
      '[role="presentation"]',
    )!;
    arrow.style.pointerEvents = 'auto';
    const box = arrow.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    arrow.style.pointerEvents = '';
    return arrow.contains(hit);
  });

  expect(arrowOnTop).toBe(true);
});

test('a linked Card in a linked row opens its own link', async ({ page }) => {
  await expectCleanHydration(page, '/tables');
  const cardRow = page.locator('#card-row tbody tr').nth(1);

  await clickCenter(cardRow.getByText('Linked card 2'));

  await expect(page).toHaveURL(/#card-2$/);

  await clickCenter(cardRow.getByText('Card body 2'));

  await expect(page).toHaveURL(/#card-2$/);

  // The empty cell after the Card opens the row's link.
  await clickCenter(cardRow.getByRole('cell').nth(2));

  await expect(page).toHaveURL(/#open-2$/);
});

test('a row whose only link is in a Card keeps its own clicks', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');

  // The name cell of the first row takes the click itself, so text can be
  // selected and its own clickable things work.
  const cell = page
    .locator('#card-row tbody tr')
    .first()
    .getByRole('cell')
    .first();
  const hitsCell = await cell.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    return hit === el || el.contains(hit);
  });

  expect(hitsCell).toBe(true);
});

test('row links in a table inside a Card in a cell stay in their rows', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');

  // A selector can not tell these rows from a row with a linked Card, so
  // the cells keep their clicks. A click opens no link of another row, and
  // no link from the text of the Card.
  const inner = page.locator('#inner-links');
  await clickCenter(page.getByText('Card text'));

  expect(hash(page)).toBe('');

  await clickCenter(inner.getByRole('cell', { name: 'Lillehammer' }));

  // Firefox and WebKit let an empty part of a cell reach the overlay below
  // it, so the row's own link may open.
  expect(['', '#inner-2']).toContain(hash(page));

  await inner.getByRole('link', { name: 'Mia' }).click();

  await expect(page).toHaveURL(/#inner-1$/);
});

test('a row selects in a table inside a plain Card', async ({ page }) => {
  await expectCleanHydration(page, '/tables');

  const checkbox = page.getByRole('checkbox', {
    name: 'Select Kim',
    exact: true,
  });
  await checkbox.locator('xpath=..').click();

  await expect(checkbox).toBeChecked();
  expect(hash(page)).toBe('');
});

test('a tap on a sticky row header opens the row link, also when scrolled', async ({
  page,
}) => {
  await expectCleanHydration(page, '/tables');
  // A sticky row header, `<th scope="row">`.
  const sticky = page.locator('#own-markup tbody tr').first().locator('th');

  await clickCenter(sticky);

  await expect(page).toHaveURL(/#own-1$/);

  await page.evaluate(() => {
    history.replaceState(null, '', location.pathname);
    document.getElementById('own-markup-scroll')!.scrollLeft = 400;
  });

  expect(hash(page)).toBe('');

  await clickCenter(sticky);

  await expect(page).toHaveURL(/#own-1$/);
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

  // On ::before, above the cells: the overlay on ::after is below them.
  const ring = await link.evaluate((el) => {
    const before = getComputedStyle(el, '::before');
    return { shadow: before.boxShadow, position: before.position };
  });

  expect(ring.shadow).not.toBe('none');
  expect(ring.position).toBe('absolute');

  await page.keyboard.press('Tab');

  await expect(page.getByRole('button', { name: 'Remove Eva' })).toBeFocused();
});

test.describe('on a phone', () => {
  test.skip(
    ({ browserName }) => browserName === 'firefox',
    'Firefox has no mobile emulation',
  );

  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test('rows with only text are at least 44px high', async ({ page }) => {
    await expectCleanHydration(page, '/tables');

    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    ).toBe(true);

    const rows = page.locator('#text-rows tbody tr');

    for (const index of [0, 1]) {
      const box = (await rows.nth(index).boundingBox())!;

      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    // A finger just above or below the edge between two rows hits the
    // link of that row.
    const hits = await rows.nth(1).evaluate((el) => {
      el.scrollIntoView({ block: 'center' });
      const box = el.getBoundingClientRect();
      const x = box.x + box.width * 0.75;
      const at = (y: number) =>
        document.elementFromPoint(x, y)?.closest('a')?.textContent ?? null;
      return [at(box.top - 3), at(box.top + 3)];
    });

    expect(hits).toEqual(['Gro', 'Hans']);
  });
});
