import { expect, test, type Locator } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/content-layout');
});

const background = (item: Locator) =>
  item.evaluate((e) => getComputedStyle(e).backgroundColor);

test('footer link buttons keep their own text color', async ({ page }) => {
  const color = await page
    .getByText('Buy')
    .evaluate((e) => getComputedStyle(e).color);

  for (const name of ['Pay', 'Order']) {
    await expect(page.getByRole('link', { name })).toHaveCSS('color', color);
  }
});

test('a conditional column leaves no extra footer divider', async ({
  page,
}) => {
  await expect(page.getByText('Copyright')).toHaveCSS(
    'border-top-width',
    '0px',
  );
});

test('inner descriptions have their own alignment and dividers', async ({
  page,
}) => {
  const value = page.getByText('Lovelace');

  await expect(value).toHaveCSS('border-top-width', '0px');
  await expect(value).toHaveCSS('text-align', /^(left|start)$/);
});

test('the close target leaves dense alert content visible', async ({
  page,
}) => {
  const message = (await page.getByText('Message').boundingBox())!;
  const close = (await page
    .getByRole('button', { name: 'Close' })
    .boundingBox())!;

  expect(
    message.y >= close.y + close.height || message.x + message.width <= close.x,
  ).toBe(true);
});

test('bars remain visible in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const track = page.getByRole('progressbar');
  const chart = page.getByRole('img', { name: 'Days' });

  expect
    .soft(await background(track.locator('div')))
    .not.toBe(await background(track));

  const canvas = await background(page.locator('body'));
  const bars = chart.locator('div[aria-hidden] > div');

  await expect(bars).toHaveCount(3);

  for (const bar of await bars.all()) {
    expect(await background(bar)).not.toBe(canvas);
  }
});

test('hover and selection include row headers and leave nested rows alone', async ({
  page,
}) => {
  const normal = page.getByText('Normal', { exact: true });
  const detail = page.getByText('Normal detail');
  const before = await background(detail);
  await normal.hover();

  expect(await background(detail)).toBe(before);

  for (const name of ['Normal', 'Selected']) {
    const header = page.getByText(name, { exact: true });
    const color = await background(header.locator('..').locator(':scope > td'));

    expect(color).not.toBe(before);
    expect(await background(header)).toBe(color);
  }
});

test('long hero words wrap at phone and desktop widths', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });

    expect(
      await page
        .locator('section')
        .evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBe(0);
  }
});
