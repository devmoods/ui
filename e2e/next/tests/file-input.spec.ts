import { type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const file = (name: string, size: number, mimeType = 'image/png') => ({
  name,
  mimeType,
  buffer: Buffer.alloc(size),
});

const input = (page: Page) => page.getByLabel('Photos');

const send = (page: Page) => page.getByRole('button', { name: 'Send' }).click();

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/file-input');
});

test('a form sends only the picked files that fit', async ({ page }) => {
  await input(page).setInputFiles([
    file('big.png', 1025),
    file('a.png', 1024),
    file('b.png', 1),
    file('c.png', 1),
  ]);

  await expect(page.getByTestId('chosen')).toHaveText('a.png, b.png');
  await expect(input(page)).toHaveAccessibleDescription(
    'big.png is larger than 1 kB c.png was not added. There was only room for 2.',
  );

  await send(page);

  await expect(page.getByTestId('sent')).toHaveText('a.png, b.png');
});

// Drops a text file and an image.
const dropFiles = async (page: Page, area: string) => {
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'notes.txt', { type: 'text/plain' }));
    transfer.items.add(new File(['x'], 'a.png', { type: 'image/png' }));
    return transfer;
  });
  await page.getByText(area).dispatchEvent('drop', { dataTransfer });
};

test('a form sends only the dropped files that fit', async ({ page }) => {
  await dropFiles(page, 'Add photos');

  await expect(page.getByTestId('chosen')).toHaveText('a.png');
  await expect(
    page.getByText('notes.txt is the wrong type of file'),
  ).toBeVisible();

  await send(page);

  await expect(page.getByTestId('sent')).toHaveText('a.png');
});

test('files that are all refused do not replace the ones before', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'firefox',
    'Playwright cancels the dialog in Firefox before it gives the files.',
  );

  // Opens the real dialog, which empties the input first.
  const pick = async (...files: ReturnType<typeof file>[]) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByText('Add photos').click();
    await (await chooser).setFiles(files);
  };

  await pick(file('a.png', 1));

  await expect(page.getByTestId('chosen')).toHaveText('a.png');

  await pick(file('big.png', 1025));

  await expect(page.getByText('big.png is larger than 1 kB')).toBeVisible();

  await send(page);

  await expect(page.getByTestId('sent')).toHaveText('a.png');
});

test('a form reset removes the files and the message', async ({ page }) => {
  await input(page).setInputFiles([file('a.png', 1), file('big.png', 1025)]);

  await expect(page.getByText('big.png is larger than 1 kB')).toBeVisible();

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(page.getByText('big.png is larger than 1 kB')).toBeHidden();
  expect(
    await input(page).evaluate((e: HTMLInputElement) => e.files!.length),
  ).toBe(0);
});

// beforeEach checks that it hydrates without errors.
test('a field in a paragraph stays there, also with a message', async ({
  page,
}) => {
  const paragraph = page.getByTestId('paragraph');

  await expect(paragraph.locator('input')).toHaveCount(1);

  await dropFiles(page, 'In a paragraph');

  await expect(paragraph.getByRole('alert')).toHaveText(
    'notes.txt is the wrong type of file',
  );
  expect(
    await paragraph
      .locator('input')
      .evaluate((e: HTMLInputElement) => e.files![0].name),
  ).toBe('a.png');
});

// `className` and `style` go on the drop area, so it must take part in the
// layout around the field.
test('a field with only a drop area fills a row with flex', async ({
  page,
}) => {
  const row = page.getByTestId('row');
  const [area, button] = await Promise.all([
    row.locator('label').evaluate((e) => e.getBoundingClientRect().width),
    row
      .getByText('Next to it')
      .evaluate((e) => e.getBoundingClientRect().width),
  ]);

  expect(area + button).toBeCloseTo(320, 0);
  expect(area).toBeGreaterThan(160);
});

test('a message does not take the drop area out of the layout', async ({
  page,
}) => {
  const height = () =>
    page
      .getByText('Tall area')
      .evaluate((e) => e.getBoundingClientRect().height);

  expect(await height()).toBeCloseTo(300, 0);

  await dropFiles(page, 'Tall area');
  const message = page.getByText('notes.txt is the wrong type of file');

  await expect(message).toBeVisible();

  // It only gives room to the message.
  const messageHeight = await message.evaluate(
    (e) => e.getBoundingClientRect().height,
  );

  expect(await height()).toBeGreaterThan(300 - messageHeight - 20);
});
