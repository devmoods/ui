import { expect, test } from '@playwright/test';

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

test('a single row wraps in a narrow panel and keeps the choice when widened', async ({
  page,
}) => {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Avatar');
  const size = page.getByRole('radiogroup', { name: 'Size' });
  const rows = () =>
    size
      .locator('label')
      .evaluateAll(
        (labels) =>
          new Set(labels.map((label) => label.getBoundingClientRect().top))
            .size,
      );

  await expect.poll(rows).toBe(1);
  // Less than the space needed by five 44px segments.
  await page.setViewportSize({ width: 280, height: 844 });

  await expect.poll(rows).toBeGreaterThan(1);
  expect(await size.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);

  await size.getByText('80', { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });

  await expect.poll(rows).toBe(1);
  await expect(size.getByRole('radio', { name: '80' })).toBeChecked();
});
