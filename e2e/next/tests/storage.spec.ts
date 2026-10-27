// Values saved in the browser are not known to the server. The first render
// in the browser must still match the server HTML.
import { expect, test } from '@playwright/test';

import { expectCleanHydration, luminance } from './helpers';

// The server does not know the saved value, so both are checked in one test.
test('a saved dark mode choice hydrates (#19)', async ({ browser }) => {
  for (const saved of ['true', 'false']) {
    const page = await browser.newPage();
    await page.addInitScript((value) => {
      window.localStorage.setItem('dmk-dark-mode', value);
    }, saved);
    await test.step(`saved ${saved}`, async () => {
      await expectCleanHydration(page, '/storage');
      // The saved choice is used after hydration, in the theme colors too.
      const bodyLuminance = async () =>
        luminance(
          await page.evaluate(
            () => getComputedStyle(document.body).backgroundColor,
          ),
        );
      if (saved === 'true') {
        await expect.poll(bodyLuminance).toBeLessThan(0.5);
      } else {
        await expect.poll(bodyLuminance).toBeGreaterThan(0.5);
      }
    });
    await page.close();
  }
});

// The app's JavaScript is blocked, so the page shows what the user sees
// before hydration. Inline scripts still run.
test('a saved dark mode choice shows before hydration (#38)', async ({
  browser,
}) => {
  const cases = [
    { saved: 'true', colorScheme: 'light', dark: true },
    { saved: 'false', colorScheme: 'dark', dark: false },
    // With respectDefaultDarkMode and nothing saved, the system setting is used
    { saved: null, colorScheme: 'light', dark: false },
    { saved: null, colorScheme: 'dark', dark: true },
  ] as const;
  for (const { saved, colorScheme, dark } of cases) {
    const page = await browser.newPage({ colorScheme });
    await page.addInitScript((value) => {
      if (value != null) {
        window.localStorage.setItem('dmk-dark-mode', value);
      }
    }, saved);
    await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) =>
      route.abort(),
    );
    await test.step(`saved ${saved}, system ${colorScheme}`, async () => {
      await page.goto('/storage');
      const color = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      );
      if (dark) {
        expect(luminance(color)).toBeLessThan(0.5);
      } else {
        expect(luminance(color)).toBeGreaterThan(0.5);
      }
      expect(
        await page.evaluate(() => document.documentElement.dataset.hydrated),
      ).toBeUndefined();
    });
    await page.close();
  }
});

test('a saved useStorageState value hydrates (#19)', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('ssr-count', '5');
  });
  await expectCleanHydration(page, '/storage');
  await expect(page.locator('#count')).toHaveText('5');
});

test('useFormStorage restores the saved value (#21)', async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem('ssr-form', JSON.stringify({ name: 'Kari' }));
  });
  await expectCleanHydration(page, '/form-storage');
  await expect(page.getByLabel('Name')).toHaveValue('Kari');
});
