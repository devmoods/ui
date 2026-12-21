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

// Convert oklch() and other CSS colors to sRGB. Paint the foreground
// over the background so a translucent outline is measured as it appears.
function colors(
  element: Locator,
  foreground: 'color' | 'outlineColor' | 'ring' | 'star',
) {
  return element.evaluate(async (node, property) => {
    // Reduced motion still gives color transitions a short duration.
    await Promise.allSettled(
      node
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished),
    );
    const context = document.createElement('canvas').getContext('2d')!;
    function paint(color: string) {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    }
    if (property === 'ring') {
      const [track, arc] = node.querySelectorAll('circle');
      const background = paint(getComputedStyle(track).stroke);
      return { background, foreground: paint(getComputedStyle(arc).stroke) };
    }
    const style = getComputedStyle(node);
    if (property === 'star') {
      const card = node.closest('form')!;
      const background = paint(getComputedStyle(card).backgroundColor);
      return { background, foreground: paint(style.color) };
    }
    const background = paint(style.backgroundColor);
    return { background, foreground: paint(style[property]) };
  }, foreground);
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = ['brutalist', 'comic', 'aurora'];

for (const theme of themes) {
  test(`${theme} sidebar and current page keep their tint and focus in dark mode`, async ({
    page,
  }) => {
    const sidebar = await openSidebar(page, theme, 'light');
    const current = sidebar.locator('[aria-current="page"]');
    await sidebar.getByRole('searchbox').press('Tab');

    await expect(current).toBeFocused();

    async function readSidebar() {
      await expect(current).toHaveCSS('outline-style', 'solid');

      const { background: panel } = await colors(sidebar, 'color');
      const { background: row, foreground: outline } = await colors(
        current,
        'outlineColor',
      );

      expect(row).not.toEqual(panel);

      // Warm yellow in Brutalist and Comic, violet in Aurora. The default
      // slate has more green than red in both modes.
      for (const [red, green, blue] of [panel, row]) {
        expect(red).toBeGreaterThan(green);

        if (theme === 'aurora') {
          expect(blue).toBeGreaterThan(red);
        } else {
          expect(green).toBeGreaterThan(blue);
        }
      }
      return { panel, row, outline };
    }

    const light = await readSidebar();
    await page.emulateMedia({ colorScheme: 'dark' });

    await expect(page.locator('body')).toHaveAttribute('data-mode', 'dark');

    const dark = await readSidebar();

    expect(luminance(dark.panel)).toBeLessThan(luminance(light.panel));
    expect(luminance(dark.row)).toBeLessThan(luminance(light.row));

    // The keyboard outline is inset into the current row.
    for (const { row, outline } of [light, dark]) {
      expect(contrast(row, outline)).toBeGreaterThanOrEqual(3);
    }
  });
}

for (const mode of ['light', 'dark'] as const) {
  test(`iOS selected rating star stands out against the review card in ${mode} mode`, async ({
    page,
  }) => {
    await storybookTheme('ios', mode)(page);
    await page.goto('/components/Rating');

    await expect(page.locator('body')).toHaveAttribute('data-mode', mode);

    const card = page.locator('form').filter({ hasText: 'Your review' });
    const star = card.locator('label:has(+ input[type="radio"]:checked)');

    await expect(star).toBeVisible();

    const { background, foreground } = await colors(star, 'star');

    expect(contrast(background, foreground)).toBeGreaterThanOrEqual(3);
  });

  test(`Brutalist Steps ring stands out against its track in ${mode} mode`, async ({
    page,
  }) => {
    await storybookTheme('brutalist', mode)(page);
    await page.goto('/components/CircularProgress');

    await expect(page.locator('body')).toHaveAttribute('data-mode', mode);

    const steps = page.getByRole('progressbar', { name: 'Steps' });

    await expect(steps).toBeVisible();

    const { background, foreground } = await colors(steps, 'ring');

    expect(contrast(background, foreground)).toBeGreaterThanOrEqual(3);
  });

  for (const theme of themes) {
    test(`${theme} TimePicker Clear stays readable while pressed in ${mode} mode`, async ({
      page,
    }) => {
      await storybookTheme(theme, mode)(page);
      await page.goto('/components/TimePicker');

      await expect(page.locator('body')).toHaveAttribute('data-mode', mode);

      await page.getByRole('combobox', { name: 'Meeting time' }).click();
      const clear = page.getByRole('button', { name: 'Clear', exact: true });
      await clear.hover();
      await page.mouse.down();
      try {
        await expect(clear.and(page.locator(':active'))).toBeVisible();

        const { background, foreground } = await colors(clear, 'color');

        expect(contrast(background, foreground)).toBeGreaterThanOrEqual(4.5);
      } finally {
        await page.mouse.up();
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
