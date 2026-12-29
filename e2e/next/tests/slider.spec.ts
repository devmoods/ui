import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('the track of a Slider without a value follows new limits', async ({
  page,
}) => {
  await expectCleanHydration(page, '/slider');
  const slider = page.getByRole('slider');
  const track = () =>
    slider.evaluate((input) => input.style.getPropertyValue('--value'));

  const click = (name: string) => page.getByRole('button', { name }).click();

  // The browser moves the value to the nearest step.
  await click('Big steps');

  await expect(slider).toHaveValue('90');
  await expect.poll(track).toBe('90%');

  await click('Low limit');

  await expect(slider).toHaveValue('30');
  await expect.poll(track).toBe('75%');

  await click('High limit');

  await expect(slider).toHaveValue('30');
  await expect.poll(track).toBe('30%');
});
