// Spreadsheet in a real browser: focus, pointer events, the clipboard and
// touch. jsdom moves no focus on a click and has no layout.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const cell = (page: Page, row: number, col: number) =>
  page.locator(`[role=grid] [data-row="${row}"] [data-col="${col}"]`);
const address = (page: Page) =>
  page.getByRole('textbox', { name: 'Cell address' });
const editor = (page: Page) => page.locator('[role=grid] textarea');

test.describe('with a mouse', () => {
  test('edits a cell and computes the total', async ({ page }) => {
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 1, 1).click();
    await page.keyboard.type('50');
    await expect(editor(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(cell(page, 3, 1)).toHaveText('80');
    await expect(page.getByRole('grid')).toBeFocused();
  });

  test('a click on a cell while typing a formula adds its address', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 5, 1).click();
    await page.keyboard.type('=');
    await cell(page, 1, 1).click();
    await page.keyboard.type('+');
    await cell(page, 2, 1).click();
    // The focus stays in the editor, so the edit goes on.
    await expect(editor(page)).toBeFocused();
    await expect(editor(page)).toHaveValue('=B2+B3');
    await page.keyboard.press('Enter');
    await expect(cell(page, 5, 1)).toHaveText('79');
  });

  test('selects a range by dragging', async ({ page }) => {
    await expectCleanHydration(page, '/spreadsheet');
    const from = (await cell(page, 0, 0).boundingBox())!;
    const to = (await cell(page, 2, 1).boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(to.x + 10, to.y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(address(page)).toHaveValue('A1:B3');
  });

  test('copies the selection with the keyboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 1, 0).click();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ControlOrMeta+c');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toBe('Coffee\t49\nTea\t30');
  });
});

test('a grid taller than the window shows the rows the page scrolls to', async ({
  page,
}) => {
  await expectCleanHydration(page, '/spreadsheet/tall');
  await page.mouse.wheel(0, 4000);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(3000);
  // Row 130 is about 4100 pixels down the grid.
  await expect(cell(page, 129, 0)).toHaveText('Row 130');
  await cell(page, 129, 0).click();
  await expect(address(page)).toHaveValue('A130');
});

test('cuts the selection with the keyboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await expectCleanHydration(page, '/spreadsheet');
  await cell(page, 2, 0).click();
  await page.keyboard.press('ControlOrMeta+x');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toBe('Tea');
  await expect(cell(page, 2, 0)).toHaveText('');
});

test.describe('with touch', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test('a tap selects, and a second tap edits with the keyboard open', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 2, 0).tap();
    await expect(address(page)).toHaveValue('A3');
    await expect(editor(page)).toHaveCount(0);
    await cell(page, 2, 0).tap();
    await expect(editor(page)).toBeFocused();
    await expect(editor(page)).toHaveValue('Tea');
    // 16px or more, so iOS does not zoom in on the field.
    const fontSize = await editor(page).evaluate(
      (element) => getComputedStyle(element).fontSize,
    );
    expect(parseFloat(fontSize)).toBeGreaterThanOrEqual(16);
  });
});
