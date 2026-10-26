// Values saved in the browser are not known to the server. The first render
// in the browser must still match the server HTML.
import { expect, test } from '@playwright/test';

import { expectCleanHydration, luminance } from './helpers';

// The server guesses one of the two values (#18), so both are
// checked in one test.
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
