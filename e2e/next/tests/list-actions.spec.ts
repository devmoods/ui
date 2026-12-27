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

    test('a row at the edge of the screen stays open when Tab scrolls to its buttons', async ({
      page,
    }) => {
      const row = page
        .getByRole('list', { name: 'Fields' })
        .getByRole('listitem');
      const read = row.getByRole('button', { name: 'Read', exact: true });
      const scrollY = () => page.evaluate(() => window.scrollY);

      // The bottom edge of the screen cuts off the last part of the row.
      const { y, height } = (await row.boundingBox())!;
      await page.setViewportSize({
        width: phone.viewport.width,
        height: Math.round(y + height * 0.75),
      });
      await row
        .getByRole('button', { name: 'Start' })
        .evaluate((button) => button.focus({ preventScroll: true }));
      const before = await scrollY();

      await (await finger(page, row, 130)).drag(-110);

      await expect(
        row.getByRole('button', { name: 'Pin', exact: true }),
      ).toBeFocused();
      expect(await scrollY()).toBe(before);

      await page.keyboard.press('Tab');

      await expect.poll(scrollY).toBeGreaterThan(before);
      await expect(read).toBeInViewport({ ratio: 1 });
      await expect(read).toBeFocused();
      await expect(row).toHaveAttribute('data-swipe-row', 'open');
    });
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
