import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const rowOf = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ hasText: name });

/** Touches through Chrome's own input, so it scrolls and clicks too. */
async function finger(page: Page, row: Locator, fromEnd = 60) {
  const cdp = await page.context().newCDPSession(page);
  const box = (await row.boundingBox())!;
  const start = { x: box.x + box.width - fromEnd, y: box.y + box.height / 2 };
  const touch = (type: 'touchStart' | 'touchMove', dx = 0, dy = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: start.x + dx, y: start.y + dy, id: 1 }],
    });

  const up = () =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });

  return {
    down: () => touch('touchStart'),
    up,
    drag: async (dx: number, dy = 0) => {
      await touch('touchStart');
      for (let i = 1; i <= 10; i++) {
        await touch('touchMove', (dx * i) / 10, (dy * i) / 10);
        await page.waitForTimeout(16);
      }
      // Held still, so it is not a flick.
      await page.waitForTimeout(150);
      await up();
    },
  };
}

const exactRow = (page: Page, name: string) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByText(name, { exact: true }) });

/** One finger that goes through all of these places, from the first. */
async function path(page: Page, points: [number, number][]) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x, y, id: 1 }],
    });
  const [start, ...rest] = points;
  let [x, y] = start;
  await send('touchStart', x, y);
  return {
    go: async () => {
      for (const [nextX, nextY] of rest) {
        for (let i = 1; i <= 10; i++) {
          await send(
            'touchMove',
            x + ((nextX - x) * i) / 10,
            y + ((nextY - y) * i) / 10,
          );
          await page.waitForTimeout(16);
        }
        [x, y] = [nextX, nextY];
      }
      // Held still, so it is not a flick.
      await page.waitForTimeout(150);
    },
    up: () =>
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      }),
  };
}

const middleOf = async (row: Locator) => {
  const box = (await row.boundingBox())!;
  return box.y + box.height / 2;
};

// Without the scroll that Playwright's own focus makes.
const focusStart = (row: Locator) =>
  row
    .getByRole('button', { name: 'Start' })
    .evaluate((button) => button.focus({ preventScroll: true }));

const phone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};

test.describe('a list of people', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/list-actions');
  });

  test.describe('with a finger', () => {
    test.use(phone);

    test('a swipe shows the actions, and a scroll closes the row', async ({
      page,
    }) => {
      const row = rowOf(page, 'Kari');
      await (await finger(page, rowOf(page, 'Kari'))).drag(-150);

      await expect(row).toHaveAttribute('data-swipe-row', 'open');
      await expect(row.getByRole('button', { name: 'Archive' })).toBeInViewport(
        {
          ratio: 1,
        },
      );

      await (await finger(page, rowOf(page, 'Nora'))).drag(0, -200);

      await expect(row).toHaveAttribute('data-swipe-row', '');
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      expect(new URL(page.url()).hash).toBe('');
    });

    test('a long swipe runs its action', async ({ page }) => {
      await (await finger(page, rowOf(page, 'Kari'))).drag(-290);

      await expect(rowOf(page, 'Kari')).toHaveCount(0);
      await expect(rowOf(page, 'Ola')).toHaveCount(1);
    });

    test('a long press opens the menu, and not the link', async ({ page }) => {
      const { down, up } = await finger(page, rowOf(page, 'Ola'));

      await down();
      const menu = page.getByRole('menu', { name: 'Actions Ola' });

      await expect(menu).toBeVisible();

      await up();

      await expect(menu).toBeVisible();
      expect(new URL(page.url()).hash).toBe('');
    });
  });

  test('focus goes back to the menu button after useConfirm', async ({
    page,
  }) => {
    await rowOf(page, 'Kari').getByRole('link').focus();
    await page.keyboard.press('Tab');
    const button = page.getByRole('button', { name: 'Actions Kari' });

    await expect(button).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused();

    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: 'Delete Kari?' });

    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  });
});

test.describe('layouts', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/list-actions/layouts');
  });

  test.describe('with a finger', () => {
    test.use(phone);

    for (const dir of ['ltr', 'rtl'] as const) {
      test(`a narrow row shows the buttons it has room for, and More, in ${dir}`, async ({
        page,
      }) => {
        const list = page.getByRole('list', { name: `Narrow ${dir}` });
        const row = list.getByRole('listitem');
        const isRtl = dir === 'rtl';
        await (
          await finger(page, row, isRtl ? 150 : 50)
        ).drag(isRtl ? 100 : -100);

        await expect(row).toHaveAttribute('data-swipe-row', 'open');
        await expect(row).not.toHaveCSS('transition-property', 'translate');

        const bounds = (await list.boundingBox())!;
        const buttons = row.locator('[data-row-actions]:not([id])');
        const visible = await buttons.filter({ visible: true }).all();

        expect(visible.length).toBeGreaterThan(1);

        for (const button of visible) {
          const box = (await button.boundingBox())!;

          expect(box.width).toBeGreaterThanOrEqual(44);
          // Nothing is cut at the top or bottom of a low row.
          expect(
            await button.evaluate((el) => el.scrollHeight - el.clientHeight),
          ).toBe(0);
          expect(box.x).toBeGreaterThanOrEqual(bounds.x - 0.5);
          expect(box.x + box.width).toBeLessThanOrEqual(
            bounds.x + bounds.width + 0.5,
          );
        }

        await row.getByRole('button', { name: 'More', exact: true }).tap();
        const menu = page.getByRole('menu', { name: 'Actions Kari' });

        await expect(menu.getByRole('menuitem')).toHaveCount(5);

        // It opens where the finger is, also while the row slides back.
        const box = (await menu.boundingBox())!;
        await page.waitForTimeout(500);

        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
        expect((await menu.boundingBox())!.x).toBeCloseTo(box.x, 0);

        await menu.getByRole('menuitem', { name: 'Pin' }).tap();

        await expect(page.getByLabel('Chosen')).toHaveText('Pin');
      });
    }
  });

  test.describe('a finger on small and nested rows', () => {
    test.use(phone);

    for (const dir of ['ltr', 'rtl'] as const) {
      test(`a tiny row only shows More, and a long swipe still works, in ${dir}`, async ({
        page,
      }) => {
        const list = page.getByRole('list', { name: `Tiny ${dir}` });
        const row = list.getByRole('listitem');
        const sign = dir === 'rtl' ? 1 : -1;
        const fromEnd = dir === 'rtl' ? 110 : 10;
        await (await finger(page, row, fromEnd)).drag(sign * 65);

        await expect(row).toHaveAttribute('data-swipe-row', 'open');
        await expect(row).not.toHaveAttribute('data-row-slide');

        const visible = row
          .locator('[data-row-actions]:not([id])')
          .filter({ visible: true });

        await expect(visible).toHaveText(['More']);

        const box = (await visible.boundingBox())!;
        const bounds = (await list.boundingBox())!;

        expect(box.x).toBeGreaterThanOrEqual(bounds.x - 0.5);
        expect(box.x + box.width).toBeLessThanOrEqual(
          bounds.x + bounds.width + 0.5,
        );

        await page.keyboard.press('Escape');

        await expect(row).toHaveAttribute('data-swipe-row', '');
        await expect(row).not.toHaveAttribute('data-row-slide');

        await (await finger(page, row, fromEnd)).drag(sign * 124);

        await expect(page.getByLabel('Chosen')).toHaveText('Delete');
      });
    }

    test('a row without actions does not use those of the row around it', async ({
      page,
    }) => {
      const product = page
        .getByRole('list', { name: 'Products' })
        .getByRole('listitem');
      const order = page
        .getByRole('list', { name: 'Orders' })
        .locator('> [data-swipe-row]');

      await (await finger(page, product)).drag(-280);

      await expect(order).toHaveAttribute('data-swipe-row', '');
      await expect(page.getByLabel('Chosen')).toHaveText('');
    });

    test('a swipe keeps the transition of the app', async ({ page }) => {
      const row = page
        .getByRole('list', { name: 'Styled' })
        .getByRole('listitem');
      const own = 'transition-property: opacity; transition-duration: 1s;';
      const open = async () => {
        await (await finger(page, row)).drag(-120);

        await expect(row).toHaveAttribute('data-swipe-row', 'open');
      };

      await open();
      await page.keyboard.press('Escape');

      await expect(row).toHaveAttribute('style', own);

      await open();
      await page.getByRole('button', { name: 'No actions' }).focus();
      await page.keyboard.press('Enter');

      await expect(row).toHaveAttribute('style', own);
    });
  });

  test('link rows in a card start at the same place, and take a click at the edge', async ({
    page,
  }) => {
    const list = page.getByTestId('links');
    const starts = await Promise.all(
      ['Plain', 'Empty', 'Some'].map(
        async (name) =>
          (await list.getByText(name, { exact: true }).boundingBox())!.x,
      ),
    );

    expect(Math.max(...starts) - Math.min(...starts)).toBeLessThan(0.5);

    const { x } = (await list.boundingBox())!;

    for (const name of ['Empty', 'Some']) {
      const box = (await list.getByRole('link', { name }).boundingBox())!;
      await page.mouse.click(x + 3, box.y + box.height / 2);

      await expect(page).toHaveURL(new RegExp(`#${name.toLowerCase()}$`));
    }
  });

  test('a footer that shows keeps what is typed', async ({ page }) => {
    const field = page.getByRole('textbox', { name: 'Name' });
    await field.fill('Kari');

    await page.getByRole('button', { name: 'Note' }).click();

    await expect(page.getByText('Write a name')).toBeVisible();
    await expect(field).toHaveValue('Kari');
  });

  test.describe('a phone with a keyboard', () => {
    test.use(phone);

    test('focus can always be seen while a row is open', async ({ page }) => {
      const list = page.getByRole('list', { name: 'Fields' });
      const row = list.getByRole('listitem');
      const start = row.getByRole('button', { name: 'Start' });
      const open = async () => {
        await (await finger(page, row, 130)).drag(-110);

        await expect(row).toHaveAttribute('data-swipe-row', 'open');
      };

      await page.getByRole('button', { name: 'Note' }).focus();
      await open();
      await page.keyboard.press('Tab');

      await expect(start).toBeFocused();
      await expect(row).toHaveAttribute('data-swipe-row', '');
      await expect(start).toBeInViewport({ ratio: 1 });

      // Focus in the row goes to the first button of the swipe.
      await open();
      const pin = row.getByRole('button', { name: 'Pin', exact: true });

      await expect(pin).toBeFocused();

      // The buttons can be reached, and leaving them closes the row.
      await page.keyboard.press('Tab');

      await expect(
        row.getByRole('button', { name: 'Read', exact: true }),
      ).toBeFocused();

      await page.keyboard.press('Shift+Tab');

      await expect(pin).toBeFocused();
      await expect(row).toHaveAttribute('data-swipe-row', 'open');

      await page.keyboard.press('Shift+Tab');

      await expect(row).toHaveAttribute('data-swipe-row', '');
      await expect(
        row.getByRole('button', { name: 'Actions Field' }),
      ).toBeFocused();
    });

    // A FloatingBar gives what has focus this margin, so it is not behind it.
    for (const { name, visible, margin } of [
      { name: 'at the edge of the screen', visible: 0.75, margin: 0 },
      { name: 'behind a floating bar', visible: 1.2, margin: 104 },
    ]) {
      test(`a row ${name} stays open only for the scroll of Tab to its buttons`, async ({
        page,
      }) => {
        await page.addStyleTag({
          content: `:focus-visible { scroll-margin-bottom: ${margin}px; }`,
        });
        const row = page
          .getByRole('list', { name: 'Fields' })
          .getByRole('listitem');
        const { y, height } = (await row.boundingBox())!;
        await page.setViewportSize({
          width: phone.viewport.width,
          height: Math.round(y + height * visible),
        });
        await focusStart(row);
        await (await finger(page, row, 130)).drag(-110);

        await expect(
          row.getByRole('button', { name: 'Pin', exact: true }),
        ).toBeFocused();

        // Another scroll comes right after the one of Tab.
        await row.evaluate((element) => {
          const before = window.scrollY;
          document.addEventListener(
            'scrollend',
            () => {
              Object.assign(window, {
                afterTab: {
                  scrolled: window.scrollY > before,
                  row: element.getAttribute('data-swipe-row'),
                  focus: document.activeElement?.textContent,
                },
              });
              window.scrollBy({ top: -5, behavior: 'instant' });
            },
            { once: true },
          );
        });
        await page.keyboard.press('Tab');

        await expect
          .poll(() => page.evaluate(() => Reflect.get(window, 'afterTab')))
          .toEqual({ scrolled: true, row: 'open', focus: 'Read' });
        await expect(row).toHaveAttribute('data-swipe-row', '');
      });
    }

    test('a row in view closes with a scroll right after Tab', async ({
      page,
    }) => {
      const row = page
        .getByRole('list', { name: 'Fields' })
        .getByRole('listitem');
      const scrollY = () => page.evaluate(() => window.scrollY);
      await page.evaluate(() =>
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: 'instant',
        }),
      );
      await focusStart(row);
      await (await finger(page, row, 130)).drag(-110);

      // It has slid open.
      await expect(row).toHaveAttribute('data-swipe-row', 'open');
      await expect(row).not.toHaveAttribute('data-row-slide');

      const before = await scrollY();
      await page.evaluate(() =>
        document.addEventListener(
          'focusin',
          () => window.scrollBy({ top: -5, behavior: 'instant' }),
          { once: true },
        ),
      );
      await page.keyboard.press('Tab');

      await expect(row).toHaveAttribute('data-swipe-row', '');
      expect(await scrollY()).toBe(before - 5);
    });
  });
});

// The rows and the sheet around them listen to the same touch. Only one of them
// follows it.
test.describe('in a sheet with sizes', () => {
  test.use(phone);

  const MEDIUM = 422; // Half of 844px.

  async function openSheet(page: Page) {
    await expectCleanHydration(page, '/list-actions/sheet');
    await page.getByRole('button', { name: 'Show people' }).tap();
    const sheet = page.getByRole('dialog', { name: 'People' });

    await expect
      .poll(async () => Math.round((await sheet.boundingBox())?.y ?? 0))
      .toBe(MEDIUM);

    // Every place the sheet has had, also one it has left again.
    await sheet.evaluate((element) => {
      const seen = new Set<string>();
      new MutationObserver(() => {
        const { height, transform } = element.style;
        if (height || transform) {
          seen.add(`${height} ${transform}`);
          element.dataset.moved = [...seen].join(', ');
        }
      }).observe(element, { attributeFilter: ['style'] });
    });
    return sheet;
  }

  const scrollTop = (sheet: Locator) =>
    sheet.locator('section').evaluate((element) => element.scrollTop);

  test('a swipe on a row leaves the sheet alone, also when it turns up or down', async ({
    page,
  }) => {
    const sheet = await openSheet(page);
    const row = exactRow(page, 'Person 2');
    const y = await middleOf(row);

    for (const turn of [-150, 150]) {
      const open = await path(page, [
        [330, y],
        [180, y],
        [180, y + turn],
      ]);
      await open.go();
      await open.up();

      await expect(row).toHaveAttribute('data-swipe-row', 'open');

      const close = await path(page, [
        [60, y],
        [260, y],
        [260, y + turn],
      ]);
      await close.go();
      await close.up();

      await expect(row).toHaveAttribute('data-swipe-row', '');
    }

    await expect(sheet).not.toHaveAttribute('data-moved');
    expect(Math.round((await sheet.boundingBox())!.y)).toBe(MEDIUM);
    expect(await scrollTop(sheet)).toBe(0);
  });

  test('a drag up or down on a row moves the sheet, and not the row', async ({
    page,
  }) => {
    const sheet = await openSheet(page);
    const row = exactRow(page, 'Person 2');
    const y = await middleOf(row);

    // Sideways after it has started, which is too late for the row.
    const up = await path(page, [
      [330, y],
      [330, y - 300],
      [180, y - 300],
    ]);
    await up.go();

    await expect(row).toHaveCSS('translate', 'none');

    await up.up();

    await expect
      .poll(async () => (await sheet.boundingBox())!.height)
      .toBeGreaterThan(800);
    await expect(sheet).toHaveJSProperty('style.height', '');
    await expect(row).toHaveAttribute('data-swipe-row', '');

    const top = await middleOf(row);
    const down = await path(page, [
      [330, top],
      [330, top + 350],
    ]);
    await down.go();
    await down.up();

    await expect
      .poll(async () => Math.round((await sheet.boundingBox())!.y))
      .toBe(MEDIUM);
  });

  for (const [way, dy] of [
    ['up', -200],
    ['down', 200],
  ] as const) {
    test(`the finger that opened the menu does not move the sheet or its list ${way}`, async ({
      page,
    }) => {
      const sheet = await openSheet(page);
      const y = await middleOf(exactRow(page, 'Person 2'));
      const hold = await path(page, [
        [200, y],
        [200, y + dy],
      ]);
      const menu = page.getByRole('menu', { name: 'Actions Person 2' });

      await expect(menu).toBeVisible();

      await hold.go();
      await hold.up();

      await expect(sheet).not.toHaveAttribute('data-moved');
      expect(await scrollTop(sheet)).toBe(0);
      await expect(menu).toBeVisible();
    });
  }
});

test.describe('in a PullToRefresh', () => {
  test.use(phone);

  test('the finger that opened the menu does not refresh or scroll', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/list-actions/refresh');
    const y = await middleOf(exactRow(page, 'Person 2'));
    const menu = page.getByRole('menu', { name: 'Actions Person 2' });

    for (const dy of [300, -80]) {
      const hold = await path(page, [
        [200, y],
        [200, y + dy],
      ]);

      await expect(menu).toBeVisible();

      await hold.go();

      await expect(page.locator('[data-pulling]')).toHaveCount(0);

      await hold.up();
      // Longer than the spinner would show.
      await page.waitForTimeout(700);

      await expect(menu).toBeVisible();
      await expect(page.getByText('Refreshed 0 times')).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      await page.keyboard.press('Escape');

      await expect(menu).toBeHidden();
    }

    // The next touch pulls as usual.
    const pull = await path(page, [
      [200, y],
      [200, y + 300],
    ]);
    await pull.go();
    await pull.up();

    await expect(page.getByText('Refreshed 1 times')).toBeVisible();
  });
});

test.describe('when the menu can not load', () => {
  test.use(phone);

  test('a narrow row shows all its buttons, for a finger and the keyboard', async ({
    page,
  }) => {
    let blocked = 0;
    await page.route('**/*.js*', async (route) => {
      const response = await route.fetch();
      const isMenu = /"data-dmk-modal":"",\s*"data-row-actions":""/.test(
        await response.text(),
      );
      if (isMenu) {
        blocked += 1;
        await route.abort();
      } else {
        await route.fulfill({ response });
      }
    });
    await page.goto('/list-actions/layouts', { waitUntil: 'networkidle' });
    const row = page
      .getByRole('list', { name: 'Narrow ltr' })
      .getByRole('listitem');
    const buttons = row
      .locator('[data-row-actions]:not([id])')
      .filter({ visible: true });
    const chosen = page.getByLabel('Chosen');

    expect(blocked).toBeGreaterThan(0);

    // From More of a swipe.
    await (await finger(page, row, 50)).drag(-100);

    await expect(row).toHaveAttribute('data-swipe-row', 'open');

    await row.getByRole('button', { name: 'More', exact: true }).tap();

    await expect(buttons).toHaveText([
      'Pin',
      'Read',
      'Move',
      'Archive',
      'Delete',
    ]);

    // A finger scrolls to those that do not fit, and the row stays open.
    const archive = row.getByRole('button', { name: 'Archive', exact: true });

    await expect(row).not.toHaveAttribute('data-row-slide');
    await expect(archive).not.toBeInViewport({ ratio: 0.5 });

    const list = page.getByRole('list', { name: 'Narrow ltr' });
    await (await finger(page, list, 20)).drag(-150);

    await expect(archive).toBeInViewport({ ratio: 0.9 });
    await expect(row).toHaveAttribute('data-swipe-row', 'open');

    await archive.tap();

    await expect(chosen).toHaveText('Archive');
    await expect(row).toHaveAttribute('data-swipe-row', '');

    // From the keyboard.
    const button = row.getByRole('button', { name: 'Actions Kari' });
    await button.focus();
    await page.keyboard.press('Enter');

    await expect(buttons.first()).toBeFocused();

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    const move = row.getByRole('button', { name: 'Move', exact: true });

    await expect(move).toBeFocused();
    await expect(move).toBeInViewport({ ratio: 0.9 });

    await page.keyboard.press('Enter');

    await expect(chosen).toHaveText('Move');
    await expect(button).toBeFocused();
  });
});
