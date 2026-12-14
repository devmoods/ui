import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import { storybookTheme } from './helpers';

async function openSidebar(page: Page, theme: string, mode: 'light' | 'dark') {
  await storybookTheme(theme, mode)(page);
  await page.goto('/components/Accordion');
  await expect(page.locator('body')).toHaveAttribute('data-mode', mode);
  await expect(page.locator('main h1').first()).toHaveText('Accordion');
  if (test.info().project.name === 'phone') {
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    const box = (await button.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.synthesizeTapGesture', {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
  }
  const sidebar = page.locator('aside');
  await expect(sidebar).toBeVisible();
  return sidebar;
}

// Read the rendered color in sRGB, including themes written in oklch().
function background(element: Locator) {
  return element.evaluate((node) => {
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = getComputedStyle(node).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return { red, green, blue };
  });
}

for (const mode of ['light', 'dark'] as const) {
  for (const theme of ['brutalist', 'comic', 'aurora']) {
    test(`${theme} sidebar and current page follow the page tint in ${mode} mode`, async ({
      page,
    }) => {
      const sidebar = await openSidebar(page, theme, mode);
      const current = sidebar.locator('[aria-current="page"]');
      await expect(current).toBeVisible();
      const panel = await background(sidebar);
      const row = await background(current);
      expect(row).not.toEqual(panel);
      // Warm yellow in Brutalist and Comic, violet in Aurora. The default
      // slate has more green than red in both modes.
      for (const { red, green, blue } of [panel, row]) {
        expect(red).toBeGreaterThan(green);
        if (theme === 'aurora') {
          expect(blue).toBeGreaterThan(red);
        } else {
          expect(green).toBeGreaterThan(blue);
        }
      }
    });
  }

  test(`sidebar category labels are readable in ${mode} mode`, async ({
    page,
  }) => {
    const theme = mode === 'light' ? 'enterprise' : 'solarized';
    await page.addInitScript(() =>
      localStorage.setItem('groupByCategory', 'true'),
    );
    const sidebar = await openSidebar(page, theme, mode);
    await expect(
      sidebar.locator('li > span').filter({ hasText: /^forms$/i }),
    ).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .include('aside li > span')
      .withRules(['color-contrast'])
      .analyze();
    expect(violations).toEqual([]);
  });
}
