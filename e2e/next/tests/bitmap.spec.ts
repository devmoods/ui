import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('a query replaces the bitmap on a record switch and reuses a cached one', async ({
  page,
}) => {
  await expectCleanHydration(page, '/bitmap');
  const width = page.getByLabel('Width');
  const requests = page.getByLabel('Requests');

  await expect(requests).toHaveText('1');
  await expect(width).toHaveText('1');

  await page.getByRole('button', { name: 'Next record' }).click();

  await expect(requests).toHaveText('2');
  await expect(width).toHaveText('2');

  await page.getByRole('button', { name: 'Refetch cached image' }).click();

  await expect(requests).toHaveText('3');
  await expect(width).toHaveText('2');
  await expect(page.getByLabel('Reference')).toHaveText('same');
});
