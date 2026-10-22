// Values saved in the browser are not known to the server. The first render
// in the browser must still match the server HTML.
import { expect, test } from '@playwright/test';

import { expectCleanHydration, knownBug } from './helpers';

// Which value fails depends on what the server guesses (#18), so both are
// checked in one test.
test('a saved dark mode choice hydrates (#19)', async ({ browser }) => {
  knownBug(19);
  for (const saved of ['true', 'false']) {
    const page = await browser.newPage();
    await page.addInitScript((value) => {
      window.localStorage.setItem('dmk-dark-mode', value);
    }, saved);
    await test.step(`saved ${saved}`, async () => {
      await expectCleanHydration(page, '/storage');
    });
    await page.close();
  }
});

test('a saved useStorageState value hydrates (#19)', async ({ page }) => {
  knownBug(19);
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
