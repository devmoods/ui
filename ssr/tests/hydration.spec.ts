import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

import manifest from '../examples/manifest.json' with { type: 'json' };

test.describe('llms.txt examples hydrate', () => {
  for (const example of manifest) {
    test(`${example.path} (${example.names.join(', ')})`, async ({ page }) => {
      await expectCleanHydration(page, example.path);
    });
  }
});

test('the index page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/');
});

test('a Server Component renders library components and format (#17)', async ({
  page,
}) => {
  await expectCleanHydration(page, '/server');
  await expect(
    page.getByRole('heading', { name: 'Server page' }),
  ).toBeVisible();
  await expect(page.locator('#format')).toContainText('2026-10-20');
  await expect(
    page.getByRole('button', { name: 'Server button' }),
  ).toBeVisible();
});

test('the page with most components hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/kitchen');
  await expect(page.locator('#hooks')).toContainText('locale=nb-NO');
});

test('client components streamed in Suspense hydrate', async ({ page }) => {
  await expectCleanHydration(page, '/stream');
  await expect(page.locator('#streamed')).toBeVisible();
  await page.getByRole('tab', { name: 'B' }).click();
  await expect(page.getByRole('tabpanel', { name: 'B' })).toBeVisible();
});

test('a Pages Router page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/legacy');
  await expect(page.locator('#legacy')).toContainText('server, count=0');
  await page.getByRole('button', { name: '+1' }).click();
  await expect(page.locator('#legacy')).toContainText('count=1');
  await expect(page).toHaveTitle('Pages Router');
});
