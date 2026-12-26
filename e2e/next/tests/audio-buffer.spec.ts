import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('a query replaces the audio buffer on a record switch', async ({
  page,
}) => {
  await expectCleanHydration(page, '/audio-buffer');
  const frames = page.getByLabel('Frames');
  const requests = page.getByLabel('Requests');

  await expect(requests).toHaveText('1');
  await expect(frames).toHaveText('1');

  await page.getByRole('button', { name: 'Next record' }).click();

  await expect(requests).toHaveText('2');
  await expect(frames).toHaveText('2');
});
