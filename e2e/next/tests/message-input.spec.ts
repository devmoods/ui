import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration, watchErrors } from './helpers';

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

    const outer = (await field(page).locator('..').boundingBox())!;

    return {
      inBox: {
        left: button.x - outer.x,
        right: outer.x + outer.width - button.x - button.width,
      },
      // How far the field goes under the button.
      overlap: Math.min(
        box.x + box.width - button.x,
        button.x + button.width - box.x,
      ),
    };
  };

  const long = 'A long text that must not go under the button '.repeat(2);
  await field(page).fill(long);

  // In the last two, a part of the page goes the other way.
  for (const [outer, inner, end] of [
    ['ltr', 'ltr', 'right'],
    ['rtl', 'rtl', 'left'],
    ['rtl', 'ltr', 'right'],
    ['ltr', 'rtl', 'left'],
  ] as const) {
    await page.evaluate(
      ([root, part]) => {
        document.documentElement.dir = root;
        document.body.dir = part;
      },
      [outer, inner],
    );

    const { inBox, overlap } = await ends();

    expect(Math.round(inBox[end])).toBe(5);
    // Only its padding, not its text.
    expect(overlap).toBeLessThan(14);
  }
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
  const toggle = page.getByRole('button', { name: 'Toggle' });

  await expect(latest).toBeHidden();

  await toggle.click();

  await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();

  // Hold the fade. It can not get focus while it fades out either.
  await page.addStyleTag({
    content: '* { transition: visibility 60s 60s !important; }',
  });
  await toggle.click();

  await expect(latest).toHaveCSS('visibility', 'visible');

  const gotFocus = await latest.evaluate((element) => {
    element.focus();
    return document.activeElement === element;
  });

  expect(gotFocus).toBe(false);
});

test('Enter that is held down on the send button sends once', async ({
  page,
}) => {
  await expectCleanHydration(page, '/message-input/limits');
  const button = page
    .getByRole('group', { name: 'Always' })
    .getByRole('button', { name: 'Send' });
  const count = page.getByText(/^Times: /);

  await button.focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');

  await expect(count).toHaveText('Times: 1');

  await page.keyboard.press('Enter');

  await expect(count).toHaveText('Times: 2');
});

test('a low limit has room for one line and the send button', async ({
  page,
}) => {
  await expectCleanHydration(page, '/message-input/limits');
  const low = page.getByRole('textbox', { name: 'Low' });
  const boxOf = async () => (await low.locator('..').boundingBox())!;

  expect((await boxOf()).height).toBeGreaterThanOrEqual(44);

  // The hit area of the send button ends where the button over it starts.
  const box = await boxOf();
  await page.mouse.click(box.x + box.width - 22, box.y - 2);

  await expect(page.getByRole('button', { name: 'Tapped 1' })).toBeVisible();
  await expect(page.getByText('Sent: nothing')).toBeVisible();

  await page.mouse.click(box.x + box.width - 22, box.y + 2);

  await expect(page.getByText('Sent: Hi')).toBeVisible();

  // The limit follows the height of the screen, and it can be very low.
  await page.setViewportSize({ width: 390, height: 120 });
  const other = page.getByRole('textbox', { name: 'Fails first' });
  const height = (await other.locator('..').boundingBox())!.height;

  expect(height).toBeGreaterThanOrEqual(44);
});

test('keeps the text when the promise fails, and the app sees the error', async ({
  page,
}) => {
  await expectCleanHydration(page, '/message-input/limits');
  const errors = watchErrors(page);
  const message = page.getByRole('textbox', { name: 'Fails first' });

  await message.fill('Hi there');
  await message.press('Enter');

  // Only this error, and only once.
  await expect.poll(() => errors.length).toBe(1);
  expect(errors[0]).toContain('No network');
  await expect(message).toHaveValue('Hi there');

  await message.press('Enter');

  await expect(page.getByText('Sent: Hi there')).toBeVisible();
  await expect(message).toHaveValue('');
  expect(errors).toHaveLength(1);
});

test('the example in the guide follows new messages', async ({ page }) => {
  await expectCleanHydration(page, '/message-input/thread');
  const log = page.getByRole('log');
  const latest = page.getByText('Latest');
  const fromEnd = () =>
    log.evaluate((element) =>
      Math.round(
        element.scrollHeight - element.scrollTop - element.clientHeight,
      ),
    );

  const write = async (text: string) => {
    await field(page).fill(text);
    await field(page).press('Enter');

    await expect(log.getByText(text, { exact: true })).toBeAttached();
  };

  for (let index = 1; index <= 30; index++) {
    await write(`Message ${index}`);
  }

  expect(
    await log.evaluate(
      (element) => element.scrollHeight > element.clientHeight + 100,
    ),
  ).toBe(true);
  await expect.poll(fromEnd).toBeLessThanOrEqual(1);
  await expect(latest).toBeHidden();

  // The user reads old messages.
  await log.evaluate((element) => element.scrollTo(0, 0));

  await expect(latest).toBeVisible();

  await write('One more');

  expect(await log.evaluate((element) => element.scrollTop)).toBe(0);
  await expect(latest).toBeVisible();

  await latest.click();

  await expect.poll(fromEnd).toBeLessThanOrEqual(1);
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
