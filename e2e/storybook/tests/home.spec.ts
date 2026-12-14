import { expect, test } from '@playwright/test';

import { storybookTheme } from './helpers';

for (const theme of ['porcelain', 'melon-soda', 'star-chart']) {
  for (const mode of ['light', 'dark'] as const) {
    test(`${theme} Hero SVG tiles decode in ${mode} mode`, async ({ page }) => {
      await storybookTheme(theme, mode)(page);
      await page.goto('/');
      await expect(page.locator('body')).toHaveAttribute('data-mode', mode);
      const hero = page.locator('main [data-tinted]').first();
      await expect(hero).toHaveCSS('background-image', /data:image\/svg\+xml/);
      const tileCount = await hero.evaluate(async (element) => {
        const background = getComputedStyle(element).backgroundImage;
        const urls = new Set(
          Array.from(
            background.matchAll(/url\("(data:image\/svg\+xml[^"]+)"\)/g),
            ([, url]) => url,
          ),
        );
        for (const url of urls) {
          const image = new Image();
          image.src = url;
          await image.decode();
        }
        return urls.size;
      });
      // Each design has two distinct tiles. Porcelain repeats its rim.
      expect(tileCount).toBe(2);
    });
  }
}

test('the gallery previews and applies illustrated themes without changing other cards', async ({
  page,
}) => {
  await page.goto('/');
  const hero = page.locator('main [data-tinted]').first();
  const title = hero.getByRole('heading', { level: 1 });
  const action = hero.getByRole('button', { name: 'Get the code' });
  const gallery = page.getByRole('region', { name: 'Pick a theme' });
  const select = (name: string) =>
    gallery.getByRole('button', { name, exact: true }).click();
  const plain = gallery.locator('[data-theme-key="default"]');
  const racing = gallery.locator('[data-theme-key="pit-lane"]');
  await expect(hero).toHaveCSS('background-image', 'none');
  await expect(action).toHaveCSS('box-shadow', 'none');
  await expect(racing.locator('[data-illustrated]')).toHaveCSS(
    'background-image',
    /conic-gradient/,
  );
  await expect(racing.locator('button', { hasText: 'Save' })).not.toHaveCSS(
    'box-shadow',
    'none',
  );
  await expect(racing.locator('button', { hasText: 'Cancel' })).toHaveCSS(
    'box-shadow',
    'none',
  );

  await select('Pit Lane');
  await expect(hero).toHaveCSS('background-image', /conic-gradient/);
  await expect(title).toHaveCSS('font-weight', '400');
  await expect(plain.locator('button', { hasText: 'Save' })).toHaveCSS(
    'box-shadow',
    'none',
  );
  await expect(action).not.toHaveCSS('box-shadow', 'none');
  await action.focus();
  await page.keyboard.down('Space');
  await expect(action).toHaveCSS('box-shadow', /inset/);
  await page.keyboard.up('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await select('Default');
  await expect(hero).toHaveCSS('background-image', 'none');
  await expect(title).toHaveCSS('font-weight', '700');
  await expect(action).toHaveCSS('box-shadow', 'none');
});

test('an unavailable story does not block Home or other components', async ({
  page,
}) => {
  // Grouping needs the categories even when the stories have not loaded.
  await page.addInitScript(() =>
    localStorage.setItem('groupByCategory', 'true'),
  );
  let blocked = false;
  await page.route('**/Spreadsheet.stories-*.js', (route) => {
    blocked = true;
    return route.abort();
  });
  await page.goto('/');
  await expect(page.getByLabel('Search products')).toBeVisible();
  await expect(
    page.locator('li > span').filter({ hasText: /^forms$/i }),
  ).not.toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'forms' }).click();
  await expect(page.locator('main h1').first()).toHaveText('Forms');
  expect(blocked).toBe(false);

  await page.goto('/components/Spreadsheet');
  await expect(page.getByRole('alert')).toContainText(
    'Could not load Spreadsheet',
  );
  expect(blocked).toBe(true);
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.locator('main h1').first()).toHaveText('Spreadsheet');
});
