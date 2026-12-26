import { type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const rowOf = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ hasText: name });

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/list-actions');
});

test.describe('with a finger', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  /** Touches through Chrome's own input, so it scrolls and clicks too. */
  async function finger(page: Page, name: string) {
    const cdp = await page.context().newCDPSession(page);
    const box = (await rowOf(page, name).boundingBox())!;
    const start = { x: box.x + box.width - 60, y: box.y + box.height / 2 };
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

  test('a swipe shows the actions, and a scroll closes the row', async ({
    page,
  }) => {
    const row = rowOf(page, 'Kari');
    await (await finger(page, 'Kari')).drag(-150);

    await expect(row).toHaveAttribute('data-swipe-row', 'open');
    await expect(row.getByRole('button', { name: 'Archive' })).toBeInViewport({
      ratio: 1,
    });

    await (await finger(page, 'Nora')).drag(0, -200);

    await expect(row).toHaveAttribute('data-swipe-row', '');
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(new URL(page.url()).hash).toBe('');
  });

  test('a long swipe runs its action', async ({ page }) => {
    await (await finger(page, 'Kari')).drag(-290);

    await expect(rowOf(page, 'Kari')).toHaveCount(0);
    await expect(rowOf(page, 'Ola')).toHaveCount(1);
  });

  test('a long press opens the menu, and not the link', async ({ page }) => {
    const { down, up } = await finger(page, 'Ola');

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
