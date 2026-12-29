import { expect, type Locator, test } from '@playwright/test';

import { storybookTheme } from './helpers';

test('playground choices have names and update the example and code', async ({
  page,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Button');
  const intent = page.getByRole('radiogroup', { name: 'Intent' });
  const code = page.locator('main pre:visible').first();

  await intent.getByText('Danger').click();

  await expect(intent.getByRole('radio', { name: 'Danger' })).toBeChecked();
  await expect(
    page.getByRole('button', { name: 'Delete invoice', exact: true }),
  ).toBeVisible();
  await expect(code).toContainText('intent="danger"');

  await page.keyboard.press('ArrowLeft');

  await expect(intent.getByRole('radio', { name: 'Neutral' })).toBeChecked();
  await expect(code).toContainText('intent="neutral"');
});

test('all eight Layout spacing choices fit and work independently of padding', async ({
  page,
  isMobile,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Layout');
  const spacing = page.getByRole('radiogroup', { name: 'Spacing' });
  const padding = page.getByRole('radiogroup', { name: 'Padding' });
  const last = spacing.getByText('xxl', { exact: true });

  await expect(spacing.getByRole('radio')).toHaveCount(8);
  expect(await spacing.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
    0,
  );

  if (isMobile) {
    await last.tap();
  } else {
    await last.click();
  }

  await expect(spacing.getByRole('radio', { name: 'xxl' })).toBeChecked();
  await expect(padding.getByRole('radio', { name: 'none' })).toBeChecked();
  await expect(page.locator('main pre:visible').first()).toContainText(
    'spacing="xxl"',
  );
});

function rowCount(group: Locator) {
  return group.locator('label').evaluateAll((labels) => {
    const tops = labels.map((label) => label.getBoundingClientRect().top);
    return new Set(tops).size;
  });
}

test('Avatar keeps keyboard focus and arrow navigation when resizing', async ({
  page,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Avatar');
  const size = page.getByRole('radiogroup', { name: 'Size' });
  const medium = size.getByRole('radio', { name: '56' });
  const large = size.getByRole('radio', { name: '80' });

  await expect.poll(() => rowCount(size)).toBe(1);

  await medium.focus();
  await page.keyboard.press('ArrowRight');

  await expect(large).toBeChecked();

  // Less than the space needed by five 44px segments.
  await page.setViewportSize({ width: 280, height: 844 });

  await expect.poll(() => rowCount(size)).toBeGreaterThan(1);
  expect(await size.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await expect(large).toBeChecked();
  await expect(large).toBeFocused();

  await page.keyboard.press('ArrowLeft');

  await expect(medium).toBeChecked();

  await page.setViewportSize({ width: 390, height: 844 });

  await expect.poll(() => rowCount(size)).toBe(1);
  await expect(medium).toBeFocused();

  await page.keyboard.press('ArrowRight');

  await expect(large).toBeChecked();
});

test('a fractional column width keeps segments and resizing leaves focus elsewhere', async ({
  page,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Avatar');
  const size = page.getByRole('radiogroup', { name: 'Size' });
  const photo = page.getByRole('switch', { name: 'Photo' });

  await size.getByText('80', { exact: true }).click();
  await photo.focus();
  await page.setViewportSize({ width: 280, height: 844 });

  await expect.poll(() => rowCount(size)).toBeGreaterThan(1);
  await expect(photo).toBeFocused();

  // At some zoom levels the 260px column can measure slightly less.
  await size.evaluate((group) => {
    group.parentElement!.style.maxWidth = '259.98px';
  });
  await page.setViewportSize({ width: 390, height: 844 });

  await expect.poll(() => rowCount(size)).toBe(1);
  await expect(photo).toBeFocused();
  await expect(size.getByRole('radio', { name: '80' })).toBeChecked();
});

test('Avatar wraps the Name options without clipping any text', async ({
  page,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Avatar');
  const names = page.getByRole('radiogroup', { name: 'Name' });
  const labels = names.locator('label > span');

  await expect(labels).toHaveCount(5);

  await page.evaluate(() => document.fonts.ready);
  const clipped = await labels.evaluateAll((spans) =>
    spans
      .filter((span) => span.scrollWidth > span.clientWidth)
      .map((span) => span.textContent),
  );

  expect(clipped).toEqual([]);
  expect(await rowCount(names)).toBeGreaterThan(1);
});
