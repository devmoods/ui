import fs from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const png = fs.readFileSync(
  path.join(import.meta.dirname, '../public/test.png'),
);

const removeButton = (page: Page, name: string) =>
  page.getByRole('button', { name: `Remove ${name}` });

const choose = (page: Page, ...names: string[]) =>
  page
    .getByTestId('stack')
    .locator('input[type=file]')
    .setInputFiles(
      names.map((name) => ({ name, mimeType: 'image/png', buffer: png })),
    );

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/upload-list', {
    allowFailedRequests: ['/missing.png'],
  });
});

test('takes no space without files', async ({ page }) => {
  const field = page.getByTestId('stack').locator('label').last();
  const button = page.getByRole('button', { name: 'After the files' });

  const above = (await field.boundingBox())!;
  const below = (await button.boundingBox())!;

  // One gap of the Stack, and not one on each side of an empty list.
  expect(below.y - (above.y + above.height)).toBeCloseTo(16, 0);
});

test('shows the picture of a chosen photo', async ({ page }) => {
  await choose(page, 'a.png');

  const picture = page.getByTestId('stack').locator('img');

  await expect(picture).toHaveAttribute('src', /^blob:/);
  await expect
    .poll(() =>
      picture.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test('shows the name of a photo that failed before hydration', async ({
  page,
}) => {
  const photos = page.getByRole('group', { name: 'Photos' });

  await expect(photos.getByRole('img', { name: 'saved.png' })).toBeVisible();
  await expect(photos.getByText('missing.png', { exact: true })).toBeVisible();
  await expect(photos.locator('img')).toHaveCount(1);
});

test('focus follows when files are removed with the keyboard', async ({
  page,
}) => {
  await choose(page, 'a.png', 'b.png', 'c.png');
  await removeButton(page, 'b.png').focus();

  await page.keyboard.press('Enter');

  await expect(removeButton(page, 'c.png')).toBeFocused();
  await expect(removeButton(page, 'c.png')).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('Enter');

  await expect(removeButton(page, 'a.png')).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(page.getByRole('group', { name: 'Chosen files' })).toBeFocused();
});

test('the app can focus the file field when the last file is removed', async ({
  page,
}) => {
  await choose(page, 'a.png');
  await page.getByLabel('Return focus to the file field').check();
  const input = page.getByTestId('stack').locator('input[type=file]');
  const group = page.getByRole('group', { name: 'Chosen files' });

  await removeButton(page, 'a.png').press('Enter');

  await expect(input).toBeFocused();
  await expect(group).not.toHaveAttribute('tabindex');
});

test('Tab goes on from the place of an empty list', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari skips buttons with Tab.');

  await choose(page, 'a.png');
  await removeButton(page, 'a.png').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');

  await expect(
    page.getByRole('button', { name: 'After the files' }),
  ).toBeFocused();
});

test('focus stays on a photo that is tried again', async ({ page }) => {
  await page.getByRole('button', { name: 'Try again, missing.png' }).focus();
  await page.keyboard.press('Enter');

  await expect(removeButton(page, 'missing.png')).toBeFocused();
});

test('a tap next to the remove button of a photo counts too', async ({
  page,
}) => {
  const box = (await removeButton(page, 'saved.png').boundingBox())!;

  // Outside the round button, but inside its 44px tap area.
  await page.mouse.click(box.x + box.width + 4, box.y + box.height / 2);

  await expect(removeButton(page, 'saved.png')).toHaveCount(0);
  await expect(removeButton(page, 'missing.png')).toBeVisible();
});
