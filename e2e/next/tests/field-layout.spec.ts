import { expect, test, type Locator } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/field-layout');
});

test('compact counter stays small with a mouse', async ({ page }) => {
  await expect(page.getByRole('spinbutton')).toHaveCSS('height', '32px');
});

test('the disabled mixed mark contrasts with its box', async ({ page }) => {
  const colors = await page
    .getByRole('checkbox', { name: 'Some' })
    .evaluate((input) => {
      const box = input.nextElementSibling!;
      return [
        getComputedStyle(box).backgroundColor,
        getComputedStyle(box, '::after').borderBottomColor,
      ];
    });
  expect(colors[0]).not.toBe(colors[1]);
});

test('rating inputs do not extend the scroll area in RTL', async ({ page }) => {
  const row = page.locator('[dir=rtl]');
  await row.evaluate((e) => {
    e.style.position = 'relative';
  });
  expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
});

test.describe('touch', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  async function checkTarget(control: Locator) {
    await control.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    expect(
      await control.evaluate((e) => {
        const box = e.getBoundingClientRect();
        return [
          [0, 21],
          [0, -21],
          [21, 0],
          [-21, 0],
        ].every(([dx, dy]) =>
          e.contains(
            document.elementFromPoint(
              box.x + box.width / 2 + dx,
              box.y + box.height / 2 + dy,
            ),
          ),
        );
      }),
    ).toBe(true);
  }
  test('compact counter has room for fingers', async ({ page }) => {
    await checkTarget(page.getByRole('spinbutton'));
    for (const name of ['Increase', 'Decrease']) {
      await checkTarget(page.getByRole('button', { name }));
    }
  });
});
