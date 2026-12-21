// TimePicker in locales that write 12 hours in different ways (#165). The
// field text comes from `Intl` on the server, and must be the same in the
// browser.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// 14:30 in each locale on the page.
const timeLocales = {
  'en-US': '2:30 PM',
  'ko-KR': '오후 2:30',
  'zh-TW': '下午2:30',
  'es-MX': '2:30 p.m.',
  'ar-EG': '2:30 م',
};

test('the server renders the time as the locale writes it', async ({
  page,
}) => {
  // Without JavaScript, the server HTML stays.
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});

test('the times hydrate without a difference', async ({ page }) => {
  await expectCleanHydration(page, '/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});

test.describe('phone pickers', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test('the picker width applies to the whole control', async ({ page }) => {
    await expectCleanHydration(page, '/times');
    for (const field of await page.locator('[data-sized] > *').all()) {
      expect((await field.boundingBox())!.width).toBeCloseTo(180);
    }
  });

  test('time actions stay reachable beside the field in a short visual viewport', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    const field = page.getByRole('combobox', { name: 'Seconds' });
    await field.scrollIntoViewIfNeeded();
    await field.tap();
    const dialog = page.getByRole('dialog');

    await expect(dialog).toBeVisible();

    const box = (await field.boundingBox())!;
    await page.evaluate((top) => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { value: 240, configurable: true },
        width: { value: 224, configurable: true },
        offsetTop: { value: top, configurable: true },
        offsetLeft: { value: 12, configurable: true },
      });
      viewport.dispatchEvent(new Event('resize'));
    }, box.y - 8);

    await expect
      .poll(async () => {
        const popup = (await dialog.boundingBox())!;
        return (
          popup.x >= 12 &&
          popup.x + popup.width <= 236 &&
          popup.y >= box.y + box.height &&
          popup.y + popup.height <= box.y + 232
        );
      })
      .toBe(true);

    const ok = dialog.getByRole('button', { name: 'OK' });
    await ok.tap();

    await expect(dialog).toBeHidden();
  });

  test('unavailable Now has a disabled cursor', async ({ page }) => {
    await expectCleanHydration(page, '/times');
    await page.getByRole('combobox', { name: 'Closed' }).tap();
    const now = page.getByRole('button', { name: 'Now' });

    await expect(now).toBeDisabled();
    await expect(now).toHaveCSS('cursor', 'not-allowed');
  });

  test('the close target stays above search without a visible title', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    await page.getByLabel('Zone', { exact: true }).tap();
    const dialog = page.getByRole('dialog', { name: 'Zone' });
    const close = dialog.getByRole('button', { name: 'Close' });

    await expect(close).toBeVisible();
    expect(
      await close.evaluate((button) => {
        const box = button.getBoundingClientRect();
        return (
          button.parentElement!.getBoundingClientRect().bottom -
          (box.y + box.height / 2 + 22)
        );
      }),
    ).toBeGreaterThanOrEqual(0);
  });
});
