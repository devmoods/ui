// Hover and right-to-left styles. jsdom can not see them.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/hover-rtl');
});

test('an open Accordion row only highlights its header on hover', async ({
  page,
}) => {
  const header = page.getByRole('button', { name: 'Shipping' });
  const text = page.getByText('Ships in two days.');
  // The background behind a point, from the element there up.
  const backgroundAt = (target: typeof text) =>
    target.evaluate((element) => {
      for (let at: Element | null = element; at; at = at.parentElement) {
        const color = getComputedStyle(at).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') {
          return color;
        }
      }
      return '';
    });
  const plain = await backgroundAt(text);

  await text.hover();
  expect(await backgroundAt(text)).toBe(plain);

  await header.hover();
  await expect.poll(() => backgroundAt(header)).not.toBe(plain);
});
