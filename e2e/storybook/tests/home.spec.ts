import { expect, test } from '@playwright/test';

import { canaryThemes, storybookTheme } from './helpers';

test('the agent prompt fits and links to Getting started', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) {
    // The sidebar first appears at 600px, leaving less space than on a phone.
    await page.setViewportSize({ width: 600, height: 800 });
  }
  await page.goto('/');
  const prompt = page.getByRole('region', { name: 'Build with an AI agent' });

  await expect(prompt).toBeVisible();

  await page.evaluate(() => document.fonts.ready);
  const overflow = await prompt.evaluate(
    (el) => el.scrollWidth - el.clientWidth,
  );

  expect(overflow).toBe(0);

  await prompt.getByRole('link', { name: 'Getting started' }).click();

  await expect(page.locator('main h1').first()).toHaveText('Getting started');
});

test('the Getting started arrow fits beside the sidebar in Noir', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await storybookTheme('noir', 'light')(page);
  await page.goto('/');
  // Reserve the same space as a desktop scrollbar even with overlay scrollbars.
  await page.addStyleTag({
    content: 'html { scrollbar-width: none; padding-right: 15px; }',
  });
  const link = page
    .getByRole('main')
    .getByRole('link', { name: 'Getting started' });

  await expect(link).toBeVisible();

  await page.evaluate(() => document.fonts.ready);
  await link.scrollIntoViewIfNeeded();

  // The button can clip its icon without overflowing the panel.
  await expect(link.locator('svg')).toBeInViewport({ ratio: 1 });
});

test('choosing iOS in the gallery gives the native look unless the caller groups the actions', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  const gallery = page.getByRole('region', { name: 'Pick a theme' });
  const ios = gallery.getByRole('button', { name: /iOS/ });

  await expect(ios).toBeVisible();

  await ios.click();

  await expect(ios).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true }).first();
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });
  const action = sheet.getByRole('button', { name: 'Make a copy' });
  const cancel = sheet.getByRole('button', { name: 'Cancel' });
  await more.click();

  await expect(action).toHaveCSS('text-align', 'start');
  // The native sheet on a phone has a close button at the top.
  await expect(cancel).toHaveCount(isMobile ? 0 : 1);
  await expect(sheet).toHaveCSS('border-top-left-radius', '28px');

  await page.keyboard.press('Escape');

  await expect(sheet).toBeHidden();

  const appearance = page
    .getByRole('radiogroup', { name: 'Appearance' })
    .first();
  await appearance.getByText('Grouped').click();
  await more.click();

  await expect(action).toHaveCSS('text-align', 'center');
  await expect(cancel).toHaveCount(isMobile ? 1 : 0);
});

// A logo that is too long ends with "…", and the font differs by theme.
for (const theme of canaryThemes) {
  test(`the whole logo fits in the header on a small phone in ${theme.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await theme.use(page);
    await page.goto('/');
    const logo = page.getByRole('link', { name: '@devmoods/ui' });

    await expect(logo).toBeVisible();

    await page.evaluate(() => document.fonts.ready);
    const hidden = await logo
      .getByText('@devmoods/ui')
      .evaluate((text) => text.scrollWidth - text.clientWidth);
    const box = await logo.boundingBox();

    expect(hidden).toBe(0);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
}

for (const width of [600, 768, 1023, 1024]) {
  test(`the logo and the sign in link fit in the header at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const text = page
      .getByRole('link', { name: '@devmoods/ui' })
      .getByText('@devmoods/ui');
    const signIn = page.getByRole('link', { name: 'Sign in' });

    await expect(text).toBeVisible();
    await expect(signIn).toBeVisible();

    await page.evaluate(() => document.fonts.ready);
    const hidden = await text.evaluate((el) => el.scrollWidth - el.clientWidth);
    const box = await signIn.boundingBox();

    expect(hidden).toBe(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  });
}

test('the logo in the header gets no underline on hover', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'There is no hover on touch');

  await page.goto('/');
  const logo = page.getByRole('link', { name: '@devmoods/ui' });
  await logo.hover();

  await expect(logo).toHaveCSS('text-decoration-line', 'none');
});

test('a logo that does not fit in the header is cut with "…"', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // A theme with very wide letters.
  await storybookTheme('gameboy', 'light')(page);
  await page.goto('/');
  const logo = page.getByRole('link', { name: '@devmoods/ui' });
  const text = logo.getByText('@devmoods/ui');

  await expect(text).toHaveCSS('text-overflow', 'ellipsis');
  await expect
    .poll(() => text.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeGreaterThan(0);

  const textBox = await text.boundingBox();
  const settings = await page
    .getByRole('button', { name: 'Settings' })
    .boundingBox();

  expect(textBox!.x + textBox!.width).toBeLessThanOrEqual(settings!.x);
});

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

test('navigating between pages keeps the previous page until the next story is ready', async ({
  page,
}) => {
  await page.goto('/components/Badge');

  await expect(page.locator('main h1').first()).toHaveText('Badge');

  let dividerRequested!: () => void;
  const dividerStarted = new Promise<void>((resolve) => {
    dividerRequested = resolve;
  });
  let releaseDivider!: () => void;
  const dividerGate = new Promise<void>((resolve) => {
    releaseDivider = resolve;
  });

  await page.route('**/Divider.stories-*.js', async (route) => {
    dividerRequested();
    await dividerGate;
    await route.continue();
  });

  // Record heading visibility on every child and attribute mutation in main so
  // any blank frame, hidden previous page, or loading fallback is caught
  // regardless of rendering speed.
  await page.evaluate(() => {
    const main = document.querySelector('main')!;
    const log: { visibleHeading: string | null; hasLoader: boolean }[] = [];
    const record = () => {
      const heading = main.querySelector('h1');
      const isVisible =
        heading !== null &&
        heading.checkVisibility({
          checkOpacity: true,
          checkVisibilityCSS: true,
        }) &&
        heading.getBoundingClientRect().height > 0;
      log.push({
        visibleHeading: isVisible ? (heading.textContent ?? null) : null,
        hasLoader:
          main.querySelector('[role="status"][aria-label*="Loading"]') !== null,
      });
    };
    const observer = new MutationObserver(record);
    observer.observe(main, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'hidden', 'class', 'aria-hidden'],
    });
    Object.assign(window, { __navLog: log, __navObserver: observer });
  });

  const clickSidebarLink = async (name: string) => {
    if (test.info().project.name === 'phone') {
      await expect(page.locator('aside')).toBeHidden();

      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      const box = (await menu.boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.synthesizeTapGesture', {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      await expect(page.locator('aside')).toBeVisible();
    }
    await page
      .locator('aside')
      .getByRole('link', { name, exact: true })
      .click();
  };

  const heading = page.locator('main h1').first();

  try {
    await clickSidebarLink('Divider');
    await dividerStarted;

    // While the Divider chunk is still downloading, Badge remains visible and
    // the delayed top progress bar appears once loading takes longer than usual.
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText('Badge');
    await expect(
      page.locator('main [role="status"][aria-label*="Loading"]'),
    ).toHaveCount(0);

    const progress = page.getByRole('progressbar', { name: 'Loading' });

    await expect(progress).toBeVisible();

    const box = (await progress.boundingBox())!;

    expect(box.y).toBe(0);
    expect(box.height).toBeGreaterThan(0);

    releaseDivider();

    await expect(heading).toBeVisible();
    await expect(heading).toHaveText('Divider');
    await expect(progress).toHaveCount(0);

    // Navigating back to the already-loaded Badge page also swaps cleanly.
    await clickSidebarLink('Badge');

    await expect(heading).toBeVisible();
    await expect(heading).toHaveText('Badge');
    await expect(progress).toHaveCount(0);

    const log = await page.evaluate(() => {
      const { __navLog, __navObserver } = window as unknown as {
        __navLog: { visibleHeading: string | null; hasLoader: boolean }[];
        __navObserver: MutationObserver;
      };
      __navObserver.disconnect();
      return __navLog;
    });

    expect(log.length).toBeGreaterThan(0);
    expect(
      log.every((entry) => entry.visibleHeading !== null && !entry.hasLoader),
    ).toBe(true);
  } finally {
    releaseDivider();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});
