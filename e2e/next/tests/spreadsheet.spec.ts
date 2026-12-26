// Spreadsheet in a real browser: focus, pointer events, the clipboard and
// touch. jsdom moves no focus on a click and has no layout.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const cell = (page: Page, row: number, col: number) =>
  page.locator(`[role=grid] [data-row="${row}"] [data-col="${col}"]`);

const address = (page: Page) =>
  page.getByRole('textbox', { name: 'Cell address' });

const editor = (page: Page) => page.locator('[role=grid] textarea');

// Outside the grid, above it.
const formulaBar = (page: Page) =>
  page.getByRole('textbox', { name: 'Cell content' }).first();

const CLIP_TYPE = 'application/x-devmoods-spreadsheet';

interface ClipboardRecord {
  type: string;
  text: string;
  html: string;
  id: string;
  // False for events made by a script.
  trusted: boolean;
  // The grid wrote the clipboard itself.
  prevented: boolean;
}

// Only Chromium lets a test read the clipboard. So a listener on the
// window, which runs after the one in the grid, keeps what each copy and
// cut event put on it. (React listens on the document in Next.js.)
async function recordClipboard(page: Page) {
  await page.addInitScript((clipType) => {
    const records: ClipboardRecord[] = [];
    Object.assign(window, { clipboardRecords: records });
    for (const type of ['copy', 'cut']) {
      window.addEventListener(type, (event) => {
        const data = (event as ClipboardEvent).clipboardData!;
        records.push({
          type,
          text: data.getData('text/plain'),
          html: data.getData('text/html'),
          id: data.getData(clipType),
          trusted: event.isTrusted,
          prevented: event.defaultPrevented,
        });
      });
    }
  }, CLIP_TYPE);
}

const clipboardRecords = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { clipboardRecords: ClipboardRecord[] })
        .clipboardRecords,
  );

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

  test('copies the selection with the keyboard', async ({ page }) => {
    await recordClipboard(page);
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 1, 0).click();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ControlOrMeta+c');

    await expect.poll(() => clipboardRecords(page)).toHaveLength(1);
    expect((await clipboardRecords(page))[0]).toEqual({
      type: 'copy',
      text: 'Coffee\t49\nTea\t30',
      html: expect.stringContaining('<td>Coffee</td><td>49</td>'),
      id: expect.stringMatching(/./),
      trusted: true,
      prevented: true,
    });
    await expect(cell(page, 1, 0)).toHaveText('Coffee');
    // The grid still has the focus, and the keyboard still moves in it.
    await expect(page.getByRole('grid')).toBeFocused();

    await page.keyboard.press('ArrowDown');

    await expect(address(page)).toHaveValue('A3');
  });

  test('cuts the selection and pastes it', async ({ page }) => {
    await recordClipboard(page);
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 2, 0).click();
    await page.keyboard.press('ControlOrMeta+x');

    await expect.poll(() => clipboardRecords(page)).toHaveLength(1);
    expect((await clipboardRecords(page))[0]).toEqual({
      type: 'cut',
      text: 'Tea',
      html: expect.stringContaining('<td>Tea</td>'),
      id: expect.stringMatching(/./),
      trusted: true,
      prevented: true,
    });
    await expect(cell(page, 2, 0)).toHaveText('');

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ControlOrMeta+v');

    await expect(cell(page, 4, 0)).toHaveText('Tea');
  });

  // Headless Firefox keeps only text and HTML on the clipboard, so there
  // the grid finds its copy from the HTML.
  test('pastes its own copy with the formulas', async ({ page }) => {
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 3, 1).click();
    await page.keyboard.press('ControlOrMeta+c');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ControlOrMeta+v');

    // =SUM(B2:B3) moved one column: the formula came along, not the text 79.
    await expect(formulaBar(page)).toHaveValue('=SUM(C2:C3)');
    await expect(cell(page, 3, 2)).toHaveText('0');
  });

  test('pastes its own copy with the formulas from the HTML', async ({
    page,
  }) => {
    // Like headless Firefox: the paste has no type of our own.
    await page.addInitScript((clipType) => {
      const getData = DataTransfer.prototype.getData;
      DataTransfer.prototype.getData = function (format) {
        return format === clipType ? '' : getData.call(this, format);
      };
    }, CLIP_TYPE);
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 3, 1).click();
    await page.keyboard.press('ControlOrMeta+c');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ControlOrMeta+v');

    await expect(formulaBar(page)).toHaveValue('=SUM(C2:C3)');
  });

  test('a copy keeps its spaces in a rich text editor', async ({ page }) => {
    await expectCleanHydration(page, '/spreadsheet');
    await cell(page, 4, 0).click();
    await formulaBar(page).fill('  Part  A\tB');
    await formulaBar(page).press('Enter');
    await cell(page, 4, 0).click();
    await page.keyboard.press('ControlOrMeta+c');
    await page.evaluate(() => {
      const richText = document.createElement('div');
      richText.contentEditable = 'true';
      richText.id = 'rich-text';
      document.body.append(richText);
    });
    await page.locator('#rich-text').click();
    await page.keyboard.press('ControlOrMeta+v');

    await expect(page.locator('#rich-text td')).toHaveJSProperty(
      'innerText',
      '  Part  A\tB',
    );
  });

  test('the grid can cancel a keyboard paste and accept the next one once', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/spreadsheet');

    await page.evaluate(() => {
      document.addEventListener(
        'paste',
        () => {
          const { dataset } = document.body;
          dataset.captures = String(Number(dataset.captures ?? 0) + 1);
        },
        true,
      );
    });

    const paste = async (text: string) => {
      await address(page).fill(text);
      await address(page).selectText();
      await page.keyboard.press('ControlOrMeta+c');
      await page.keyboard.press('Escape');
      await cell(page, 1, 0).click();
      await page.evaluate(() => window.getSelection()?.removeAllRanges());
      await page.keyboard.press('ControlOrMeta+v');
    };

    await paste('Blocked');

    await expect(page.locator('body')).toHaveAttribute('data-captures', '1');
    await expect(page.getByLabel('Pastes')).toHaveText('1');
    await expect(page.getByLabel('Changes')).toHaveText('0');
    await expect(cell(page, 1, 0)).toHaveText('Coffee');

    await paste('Allowed');

    await expect(page.locator('body')).toHaveAttribute('data-captures', '2');
    await expect(page.getByLabel('Pastes')).toHaveText('2');
    await expect(page.getByLabel('Changes')).toHaveText('1');
    await expect(cell(page, 1, 0)).toHaveText('Allowed');
  });

  test('pastes text from outside the grid', async ({ page }) => {
    await expectCleanHydration(page, '/spreadsheet');
    // Text from a field on the page, as if from another app.
    await address(page).fill('Milk\tOat');
    await address(page).selectText();
    await page.keyboard.press('ControlOrMeta+c');
    await page.keyboard.press('Escape');
    await cell(page, 4, 0).click();
    await page.keyboard.press('ControlOrMeta+v');

    await expect(page.getByLabel('Pastes')).toHaveText('1');
    await expect(page.getByLabel('Page captures')).toHaveText('1');
    await expect(page.getByLabel('Changes')).toHaveText('1');
    await expect(cell(page, 4, 0)).toHaveText('Milk');
    await expect(cell(page, 4, 1)).toHaveText('Oat');
    await expect(page.getByRole('grid')).toBeFocused();
  });
});

test('a grid taller than the window shows the rows the page scrolls to', async ({
  page,
}) => {
  await expectCleanHydration(page, '/spreadsheet/tall');

  // Firefox scrolls one page at most for each turn of the wheel.
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 600);
      return page.evaluate(() => window.scrollY);
    })
    .toBeGreaterThan(3000);
  // Row 130 is about 4100 pixels down the grid.
  await expect(cell(page, 129, 0)).toHaveText('Row 130');

  await cell(page, 129, 0).click();

  await expect(address(page)).toHaveValue('A130');
});

test.describe('with touch', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    // Firefox has no mobile mode.
    isMobile: ({ browserName }, run) => run(browserName !== 'firefox'),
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
