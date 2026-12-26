import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
    Object.defineProperty(navigator, 'vendor', {
      get: () => 'Apple Computer, Inc.',
    });
  });
  await expectCleanHydration(page, '/mobile-menu');
});

test('Tab cycles in the mobile menu and outside controls are inert until Escape', async ({
  page,
}) => {
  const opener = page.getByRole('button', { name: 'Menu' }).first();
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  const first = dialog.getByRole('button', { name: 'Menu' });
  const last = dialog.getByRole('button', { name: 'Update page' });
  await last.focus();
  await page.keyboard.press('Tab');

  await expect(first).toBeFocused();

  await page.keyboard.press('Shift+Tab');

  await expect(last).toBeFocused();

  const outside = page.locator('#outside');
  await outside.focus();

  await expect(last).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(opener).toBeFocused();

  await outside.focus();

  await expect(outside).toBeFocused();
});

test('toasts in main stay usable while the drawer covers the page', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
  const undo = page.getByRole('button', { name: 'Undo' });

  await expect(undo).toBeVisible();

  await undo.tap();
  const menu = page.getByRole('dialog', { name: 'Menu' });

  await expect(menu).toBeVisible();

  await menu.press('Escape');

  await expect(
    page.getByRole('button', { name: 'Save', exact: true }),
  ).toBeVisible();
});

test('menu items and sections use the theme focus ring and cursor', async ({
  page,
  browserName,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const section = page.getByRole('button', { name: 'Shop' });
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('button', { name: 'Menu' })
    .focus();
  await page.keyboard.press('Tab');
  // WebKit skips buttons and links when tabbing by default.
  if (browserName === 'webkit') {
    await section.focus();
  }

  await expect(section).toBeFocused();
  await expect.soft(section).toHaveCSS('cursor', 'default');
  await expect.soft(section).toHaveCSS('outline-width', '4px');

  await page.keyboard.press('Tab');
  const orders = page.getByRole('link', { name: 'Orders' });
  if (browserName === 'webkit') {
    await orders.focus();
  }

  await expect(orders).toHaveCSS('outline-width', '4px');
});

// Playwright cannot make the sideways bounce of iOS Safari, so this checks
// the styles that turn it off.
test('the menu has no sideways scroll or bounce for a finger', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const menu = page.getByRole('dialog', { name: 'Menu' });

  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS('overflow-x', 'hidden');
  await expect(menu).toHaveCSS('overflow-y', 'auto');
  await expect(menu).toHaveCSS('overscroll-behavior-x', 'none');
  await expect(menu).toHaveCSS('overscroll-behavior-y', 'contain');
});

test('a swipe on a menu item that is too wide closes the menu', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Touch through Chrome');

  await page.getByRole('button', { name: 'Menu' }).first().click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  const orders = menu.getByRole('link', { name: 'Orders' });
  await orders.evaluate((link) => {
    link.style.width = '800px';
  });

  await expect
    .poll(() => menu.evaluate((el) => el.getBoundingClientRect().x))
    .toBe(0);
  expect(
    await menu.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeGreaterThan(0);

  const box = (await orders.boundingBox())!;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 250, y }],
  });
  for (let x = 230; x >= 50; x -= 20) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });

  await expect(page.locator('aside')).toBeHidden();
});

test('a palette resize tolerates the highlighted option disappearing', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.getByRole('button', { name: 'Commands' }).tap();
  const list = page.getByRole('listbox');
  const active = list.locator('[data-default-active]');

  await expect(active).toBeVisible();

  await list.evaluate(async (el) => {
    const resized = new Promise<void>((resolve) => {
      const observer = new ResizeObserver(() => {
        if (el.clientHeight <= 20) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(el);
    });
    el.querySelector('[data-default-active]')?.removeAttribute(
      'data-default-active',
    );
    el.style.maxHeight = '20px';
    await resized;
  });

  expect(errors).toEqual([]);
});

test('a disabled command does not highlight on press', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Forcing :active needs the Chrome DevTools Protocol',
  );

  await page.getByRole('button', { name: 'Commands' }).tap();
  const disabled = page.getByRole('option', { name: 'Edit' });

  await expect(disabled).toHaveAttribute('aria-disabled', 'true');

  const before = await disabled.evaluate(
    (e) => getComputedStyle(e).backgroundColor,
  );
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '[role=option][aria-disabled=true]',
  });
  await session.send('CSS.forcePseudoState', {
    nodeId,
    forcedPseudoClasses: ['active'],
  });

  await expect(disabled).toHaveCSS('background-color', before);
});

test('a mounted modal opens from the menu and gives focus back on Escape', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const settings = page.getByRole('button', { name: 'Settings' });
  await settings.press('Enter');
  const modal = page.getByRole('dialog', { name: 'Preferences' });
  const apply = modal.getByRole('button', { name: 'Apply' });
  await apply.focus();

  await expect(apply).toBeFocused();

  await apply.tap();

  await expect(modal.getByRole('button', { name: 'Applied' })).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(modal).toBeHidden();
  await expect(settings).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
});

test('a palette beside the layout can be used from the menu', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const open = page.getByRole('button', { name: 'Search everything' });
  await open.press('Enter');
  const palette = page.getByRole('dialog', { name: 'Search everything' });

  await expect(palette.getByRole('combobox')).toBeFocused();

  await page.keyboard.type('orders');

  await expect(palette.getByRole('combobox')).toHaveValue('orders');

  // Escape closes the palette, and leaves the menu open.
  await page.keyboard.press('Escape');

  await expect(palette).toBeHidden();
  await expect(open).toBeFocused();
});

test('updates behind the drawer cannot take focus or lose their own inert state', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Menu' }).first().click();
  const update = page.getByRole('button', { name: 'Update page' });
  await update.press('Enter');
  const added = page.locator('#added');

  await expect(added).toBeAttached();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toContainText(
    'Update page',
  );
  expect(
    await page
      .locator('aside')
      .evaluate((e) => e.contains(document.activeElement)),
  ).toBe(true);

  await added.focus();

  await expect(added).not.toBeFocused();

  await page.getByRole('button', { name: 'Undo' }).tap();
  await update.press('Escape');

  await expect(
    page.getByRole('button', { name: 'Save', exact: true }),
  ).toBeVisible();

  await added.focus();

  await expect(added).toBeFocused();

  await page.locator('#outside').focus();

  await expect(added).toBeFocused();
});

for (const [trigger, action, result] of [
  ['Confirm', 'Delete', 'Deleted'],
  ['Choose', 'Copy', 'Copied'],
]) {
  test(`the root provider answers ${trigger} in the open drawer`, async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
    const menu = page.getByRole('dialog', { name: 'Menu' });
    const ask = menu.getByRole('button', { name: trigger });
    await ask.press('Enter');
    const answer = page.getByRole('button', { name: action, exact: true });
    await answer.tap();

    await expect(ask).toBeFocused();
    await expect(menu.getByLabel('Answer')).toHaveText(result);

    await ask.press('Enter');

    await expect(answer).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(ask).toBeFocused();
    await expect(menu.getByLabel('Answer')).toHaveText('Cancelled');
  });
}

test('the drawer keeps a new toast in a blocked page usable', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
  const notify = page.getByRole('button', { name: 'Notify' });
  await notify.press('Enter');
  const sent = page.getByRole('button', { name: 'Sent' });
  const adjacent = page.locator('#adjacent');
  await adjacent.focus();

  await expect(sent).toBeFocused();

  await page.getByRole('button', { name: 'Undo message' }).tap();

  await expect(notify).toBeVisible();

  await adjacent.focus();

  await expect(adjacent).not.toBeFocused();
});

test('the inert fallback follows page controls in both directions', async ({
  page,
}) => {
  // Also exercise the fallback on browsers with CSS interactivity.
  await page.evaluate(() => {
    const root = document.documentElement;
    Object.defineProperty(root, 'style', {
      value: new Proxy(root.style, {
        has: (style, key) => key !== 'interactivity' && key in style,
      }),
    });
  });
  await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
  const release = page.getByRole('button', { name: 'Release control' });
  await release.press('Enter');
  const released = page.locator('#released');
  await released.focus();

  await expect(release).toBeFocused();

  const update = page.getByRole('button', { name: 'Update page' });
  await update.press('Enter');
  await update.press('Escape');
  await released.focus();

  await expect(released).toBeFocused();

  await page.locator('#outside').focus();

  await expect(released).toBeFocused();
});

// The section heading and its center, when the menu has slid in. Not with a
// trial click: it can press the heading for a moment.
async function openMenuWithHeading(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).first().press('Enter');
  const menu = page.getByRole('dialog', { name: 'Menu' });

  await expect(menu).toBeVisible();

  await menu.evaluate((element) =>
    Promise.all(element.getAnimations().map(({ finished }) => finished)),
  );
  const heading = menu.getByRole('button', { name: 'Shop' });
  const box = (await heading.boundingBox())!;

  return {
    heading,
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
}

test('a swipe that starts on a section heading does not leave it pressed', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Uses the DevTools protocol');

  const { heading, x, y } = await openMenuWithHeading(page);

  const session = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove', left: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: left, y }],
    });

  // The transition is long until the test has it, so it can not end first on
  // a slow machine. Then it gets its own duration back, and the test sets
  // the time.
  const landed = await heading.evaluateHandle((element) => {
    const result = { opacity: '' };
    element.style.transitionDuration = '1000s';
    element.addEventListener(
      'transitionrun',
      () => {
        const [animation] = element.getAnimations();
        animation.pause();
        element.style.transitionDuration = '';
        animation.effect!.updateTiming({ duration: 200 });
        animation.currentTime = 100;
        result.opacity = getComputedStyle(element).opacity;
        animation.play();
      },
      { once: true },
    );
    return result;
  });

  await touch('touchStart', x);

  // iOS Safari keeps `:active` on for the whole swipe. Hold it on here too.
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: 'aside h3 > button',
  });
  await session.send('CSS.forcePseudoState', {
    nodeId,
    forcedPseudoClasses: ['active'],
  });

  // Not pressed at once, only when the finger rests on it.
  await expect.poll(async () => (await landed.jsonValue()).opacity).toBe('1');
  await expect(heading).toHaveCSS('opacity', '0.6');

  // One move, and then the finger holds still.
  await touch('touchMove', x - 25);

  await expect(heading).toHaveCSS('opacity', '1');
});

test('Space on a section heading shows as pressed after a swipe', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Uses the DevTools protocol');

  const { heading, x, y } = await openMenuWithHeading(page);
  const session = await page.context().newCDPSession(page);

  // To the right, so the swipe does not close the menu.
  for (const [type, touchPoints] of [
    ['touchStart', [{ x, y }]],
    ['touchMove', [{ x: x + 25, y }]],
    ['touchEnd', []],
  ] as const) {
    await session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [...touchPoints],
    });
  }

  await heading.focus();

  await expect(heading).toHaveCSS('opacity', '1');

  await page.keyboard.down('Space');

  await expect(heading).toHaveCSS('opacity', '0.6');
  await expect(heading).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.up('Space');

  await expect(heading).toHaveCSS('opacity', '1');
  await expect(heading).toHaveAttribute('aria-expanded', 'false');
});
