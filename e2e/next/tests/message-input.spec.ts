import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const field = (page: Page) => page.getByRole('textbox', { name: 'Message' });

const send = (page: Page) => page.getByRole('button', { name: 'Send' });

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/message-input');
});

test('grows with the text up to a limit, and shrinks when it is sent', async ({
  page,
}) => {
  const height = async () =>
    Math.round((await field(page).boundingBox())!.height);
  const start = await height();

  await field(page).fill('One\nTwo\nThree');
  await expect.poll(height).toBe(start + 44);

  await field(page).fill('Line\n'.repeat(30));
  await expect.poll(height).toBe(140);

  await field(page).press('Enter');

  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect.poll(height).toBe(start);
});

test('the buttons keep focus in the field', async ({ page }) => {
  await field(page).pressSequentially('Hi');
  await page.getByRole('button', { name: 'Add a picture' }).click();
  await expect(field(page)).toBeFocused();

  await send(page).click();

  await expect(page.getByRole('listitem')).toHaveText(['Hi']);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('');
});

test('the send button is at the end of the line, also from right to left', async ({
  page,
}) => {
  const ends = async () => {
    const box = (await field(page).boundingBox())!;
    const button = (await send(page).boundingBox())!;

    return {
      left: Math.round(button.x - box.x),
      right: Math.round(box.x + box.width - button.x - button.width),
    };
  };

  expect((await ends()).right).toBeLessThan(8);
  await expect(field(page)).toHaveCSS('padding-right', '44px');

  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });

  expect((await ends()).left).toBeLessThan(8);
  await expect(field(page)).toHaveCSS('padding-left', '44px');
  await expect(field(page)).toHaveCSS('padding-right', '14px');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

  test('a tap on the send button keeps the keyboard open', async ({ page }) => {
    await field(page).tap();
    await page.keyboard.type('Hi');
    // The edge of the box is 5px from the button.
    const box = (await send(page).boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height + 4);

    await expect(page.getByRole('listitem')).toHaveText(['Hi']);
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveCSS('font-size', '16px');
  });
});

test('ScrollToEndButton can only be reached while it shows', async ({
  page,
}) => {
  const latest = page.getByText('Latest');

  await expect(latest).toBeHidden();

  await page.getByRole('button', { name: 'Toggle' }).click();
  await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();

  await page.getByRole('button', { name: 'Toggle' }).click();
  await expect(latest).toBeHidden();
});

test('a tinted badge keeps the case, unless it is told not to', async ({
  page,
}) => {
  for (const [text, transform] of [
    ['Solid', 'uppercase'],
    ['Tinted', 'none'],
    ['Loud', 'uppercase'],
  ]) {
    await expect(page.getByText(text)).toHaveCSS('text-transform', transform);
  }
});
