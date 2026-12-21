import path from 'node:path';

import { expect, test } from '@playwright/test';
import { createServer } from 'vite';

test('the dev server shows Home and grouped navigation without fetching other stories', async ({
  page,
}) => {
  const server = await createServer({
    root: path.resolve(import.meta.dirname, '../../..'),
    server: { host: '127.0.0.1', port: 0 },
  });
  try {
    await server.listen();
    await page.addInitScript(() =>
      localStorage.setItem('groupByCategory', 'true'),
    );
    const blocked: string[] = [];
    // Include Vite queries, even when a request only asks for metadata.
    await page.route('**/Spreadsheet.stories.tsx*', (route) => {
      blocked.push(route.request().url());
      return route.abort();
    });
    await page.goto(server.resolvedUrls!.local[0]);

    expect(blocked).toEqual([]);
    // The first start can include Vite optimizing dependencies and reloading.
    await expect(page.getByLabel('Search products')).toBeVisible({
      timeout: 20000,
    });
    await expect(
      page.locator('li > span').filter({ hasText: /^forms$/i }),
    ).toBeVisible();

    await page.locator('main').getByRole('link', { name: 'forms' }).click();

    await expect(page.locator('main h1').first()).toHaveText('Forms');
    expect(blocked).toEqual([]);
  } finally {
    await server.close();
  }
});
