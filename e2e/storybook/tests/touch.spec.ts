// Touch on a phone, 390px wide. Taps and long presses go through Chrome's
// own gestures (Input.synthesizeTapGesture), like a finger: plain touch
// events do not make clicks.
import {
  type CDPSession,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';

import {
  canaryThemes,
  knownProblems,
  type Problems,
  saveProblems,
  storybookTheme,
  storyPages,
} from './helpers';

interface Point {
  x: number;
  y: number;
}

async function fingers(page: Page) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: Point[],
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y }) => ({ x, y, id: 1 })),
    });
  return {
    tap: ({ x, y }: Point) =>
      cdp.send('Input.synthesizeTapGesture', { x, y, duration: 50 }),
    /**
     * Holds a finger down for a second. Chrome sends a click when it
     * lifts, like a phone does.
     */
    longPress: async (point: Point) => {
      await touch('touchStart', [point]);
      await page.waitForTimeout(1000);
      await touch('touchEnd', []);
    },
    /** Moves a finger from one point to another in `steps` moves. */
    drag: async (from: Point, to: Point, steps = 12) => {
      await touch('touchStart', [from]);
      for (let step = 1; step <= steps; step++) {
        await touch('touchMove', [
          {
            x: from.x + ((to.x - from.x) * step) / steps,
            y: from.y + ((to.y - from.y) * step) / steps,
          },
        ]);
        await page.waitForTimeout(16);
      }
      await touch('touchEnd', []);
    },
  };
}

async function centerOf(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

const defaultTheme = canaryThemes[0];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'Only on a phone');
  await defaultTheme.use(page);
});

test('shop sheets keep their height while closing and reopen with the saved price', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  await page.goto('/');
  const sheet = page.locator('[role="dialog"]:visible');

  async function open(name: string) {
    await finger.tap(
      await centerOf(page.getByRole('button', { name, exact: true })),
    );
    await expect(sheet).toHaveAttribute('data-enter');
    await sheet.evaluate(async (el) => {
      await Promise.all(
        el.getAnimations().map((animation) => animation.finished),
      );
    });
  }

  async function close(name: string) {
    // Sample in the browser, so even a slow test runner sees the exit frames.
    const sample = await sheet.evaluateHandle((el) => {
      const heights = { initial: el.clientHeight, closing: [] as number[] };
      function measure() {
        if (!el.clientHeight) {
          return;
        }
        if (!el.hasAttribute('data-enter')) {
          heights.closing.push(el.clientHeight);
        }
        requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
      return heights;
    });
    await finger.tap(
      await centerOf(sheet.getByRole('button', { name, exact: true })),
    );
    await expect(sheet).toBeHidden();
    const { initial, closing } = await sample.jsonValue();
    expect.soft([...new Set(closing)], name).toEqual([initial]);
  }

  await open('Get the code');
  await close('Close');

  const price = page.getByLabel('Price (USD)');
  await open('Edit Film camera');
  await expect(price).toBeFocused();
  const currency = sheet.getByText('USD', { exact: true });
  await expect(currency).toBeVisible();
  const amountBox = await price.boundingBox();
  const currencyBox = await currency.boundingBox();
  expect(currencyBox!.x).toBeGreaterThanOrEqual(
    amountBox!.x + amountBox!.width,
  );
  expect(currencyBox!.y).toBeGreaterThanOrEqual(amountBox!.y);
  expect(currencyBox!.y + currencyBox!.height).toBeLessThanOrEqual(
    amountBox!.y + amountBox!.height,
  );
  await price.fill('35');
  await close('Cancel');
  await open('Edit Film camera');
  await expect(price).toBeFocused();
  await expect(price).toHaveValue('149');
  await price.fill('0');
  await close('Save price');
  await open('Edit Film camera');
  await expect(price).toHaveValue('0');
});

test('a sheet closes when swiped down, and opens again at once', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/Modal');
  const button = page.getByRole('button', { name: 'Sort and filter' });
  await button.scrollIntoViewIfNeeded();
  const sheet = page.getByRole('dialog', { name: 'Sort and filter' });

  await finger.tap(await centerOf(button));
  await expect(sheet).toBeVisible();
  // Wait until it has slid up.
  await expect(sheet).toHaveJSProperty('style.transform', '');

  const header = await centerOf(sheet.locator('header'));
  await finger.drag(header, { x: header.x, y: header.y + 400 });
  await expect(sheet).toBeHidden();

  // Right after, a tap opens it again, and it is not stuck half closed.
  await finger.tap(await centerOf(button));
  await expect(sheet).toBeVisible();
  await expect
    .poll(async () => (await sheet.boundingBox())?.y ?? 0)
    .toBeLessThan(844 - 200);
});

test('swiping from an action cancels the sheet without choosing it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });
  async function open() {
    await finger.tap(await centerOf(more));
    await expect(sheet).toHaveAttribute('data-enter');
    await sheet.evaluate(async (el) => {
      await Promise.all(
        el.getAnimations().map((animation) => animation.finished),
      );
    });
  }

  await open();
  const copy = sheet.getByRole('button', { name: 'Make a copy' });
  await expect(copy).toHaveAccessibleDescription(
    'Include all notes and photos',
  );
  const start = await centerOf(copy);
  await finger.drag(start, { x: start.x, y: start.y + 150 });
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(more).toBeFocused();
  await open();
  await finger.tap(await centerOf(copy));
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Selected “duplicate”')).toBeVisible();
});

test('a confirmation after an action returns focus to the original trigger', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true });
  await finger.tap(await centerOf(more));
  const sheet = page.getByRole('dialog', { name: 'Summer trip', exact: true });
  await finger.tap(
    await centerOf(sheet.getByRole('button', { name: 'Delete' })),
  );
  const confirm = page.getByRole('dialog', { name: 'Delete Summer trip?' });
  await expect(sheet).toBeHidden();
  await finger.tap(
    await centerOf(confirm.getByRole('button', { name: 'Cancel' })),
  );
  await expect(more).toBeFocused();
});

test('a long list keeps search and Cancel in view over a modal', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await finger.tap(await centerOf(button('Edit project')));
  const move = button('Move project');
  await finger.tap(await centerOf(move));
  const sheet = page.getByRole('dialog', { name: 'Move to workspace' });
  const search = sheet.getByRole('searchbox');
  await expect(button('Design')).toBeFocused();
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(button('Cancel')).toBeInViewport({ ratio: 1 });
  await button('Travel').scrollIntoViewIfNeeded();
  await expect(search).toBeInViewport({ ratio: 1 });
  await finger.tap(await centerOf(search));
  await page.keyboard.type('sale');
  await finger.tap(await centerOf(button('Sales')));
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Summer trip is in Sales.')).toBeVisible();
  await expect(move).toBeFocused();
});

test('a long press on a link shows its tooltip, and does not follow the link', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/Tooltip');
  await finger.tap(
    await centerOf(
      page.getByRole('radiogroup').getByText('Link', { exact: true }),
    ),
  );
  const link = page.getByRole('link', { name: '#1043' });
  await expect(link).toBeVisible();
  const url = page.url();

  await finger.longPress(await centerOf(link));

  await expect(page.getByRole('tooltip')).toHaveText(
    'Invoice to Fjord Bakeri AS',
  );
  expect(page.url()).toBe(url);
});

test('pulling down a list loads new items', async ({ page }) => {
  const finger = await fingers(page);
  await page.goto('/components/PullToRefresh');
  const list = page.locator('[aria-busy], [class*="_scroller_"]').first();
  await list.scrollIntoViewIfNeeded();
  const items = list.getByRole('listitem');
  const before = await items.count();
  expect(before).toBeGreaterThan(0);

  const top = await list.boundingBox();
  const from = { x: top!.x + top!.width / 2, y: top!.y + 20 };
  await finger.drag(from, { x: from.x, y: from.y + 200 }, 20);

  await expect(list).toHaveAttribute('aria-busy', 'true');
  await expect(list).not.toHaveAttribute('aria-busy', { timeout: 5000 });
  await expect(items).toHaveCount(before + 1);
});

/** Opens the filter panel of the FilterToolbar story. */
async function openFilterPanel(page: Page) {
  const finger = await fingers(page);
  await page.goto('/components/Popover');
  const button = page.getByRole('button', { name: /^Filters/ });
  await finger.tap(await centerOf(button));
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await expect(panel).toBeVisible();
  return { button, panel };
}

/** The padding of a popover, and the theme's --spacing-m. */
const paddingAndToken = (panel: Locator) =>
  panel.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      padding: style.padding,
      token: style.getPropertyValue('--spacing-m').trim(),
    };
  });

// The FilterToolbar story: room inside the popover, options as far apart as
// the rest of the form, and a count in the button that is smaller than the
// text, with room before it.
test('the filter panel is spaced like the rest of a form', async ({ page }) => {
  const { button, panel } = await openFilterPanel(page);

  expect(await paddingAndToken(panel)).toEqual({
    padding: '16px',
    token: '16px',
  });

  // Rows of 44px with no gap between them, so the boxes are 18px apart.
  const rows = panel.locator('label:has(input[type="checkbox"])');
  const first = (await rows.nth(0).boundingBox())!;
  const second = (await rows.nth(1).boundingBox())!;
  expect(first.height).toBe(44);
  expect(second.y - (first.y + first.height)).toBe(0);
  const boxes = panel.locator('[class*="_checkbox_"]');
  const firstBox = (await boxes.nth(0).boundingBox())!;
  const secondBox = (await boxes.nth(1).boundingBox())!;
  expect(secondBox.y - (firstBox.y + firstBox.height)).toBe(18);

  const count = await button.evaluate((el) => {
    const badge = el.querySelector('[class*="_badge_"]')!;
    const text = [...el.querySelectorAll('span')]
      .flatMap((span) => [...span.childNodes])
      .find((node) => node.textContent === 'Filters')!;
    const range = document.createRange();
    range.selectNode(text);
    const box = badge.getBoundingClientRect();
    return {
      height: box.height,
      buttonHeight: el.getBoundingClientRect().height,
      room: box.left - range.getBoundingClientRect().right,
    };
  });
  expect(count.height).toBeLessThan(count.buttonHeight / 2);
  expect(count.room).toBeGreaterThanOrEqual(7.5);
});

// The padding follows the theme. Enterprise has a smaller --spacing-m.
test('the filter panel has the padding of the theme', async ({ page }) => {
  await storybookTheme('enterprise', 'light')(page);
  const { panel } = await openFilterPanel(page);

  expect(await paddingAndToken(panel)).toEqual({
    padding: '8px',
    token: '8px',
  });
});

// Everything that can be tapped in a story is at least 44px tall and
// wide, also when the box is smaller and a larger area around it takes the
// tap. Links in running text are left out, as WCAG allows. Stacked menu
// links in a sidebar are allowed to be smaller (AGENTS.md). Known ones are
// in known-problems.json, like the problems in themes.spec.ts.
for (const story of storyPages) {
  test(`tap targets in ${story} are 44px`, async ({ page }) => {
    await page.goto(`/components/${story}`);
    await expect(page.locator('main h1').first()).toHaveText(story);
    await page.waitForLoadState('networkidle');

    const small = await page.evaluate(() => {
      const size = 44;
      const selector = [
        'button',
        'a[href]',
        'select',
        'input:not([type="hidden"])',
        'textarea',
        'summary',
        '[role="button"]',
        '[role="tab"]',
        '[role="menuitem"]',
        '[role="option"]',
      ].join(',');
      // What the finger hits: a visually hidden checkbox is tapped on its
      // label.
      const tapped = (element: Element) =>
        element instanceof HTMLInputElement && element.labels?.[0]
          ? element.labels[0]
          : element;
      const found: string[] = [];
      for (const viewport of document.querySelectorAll(
        'main [class*="_viewport_"]',
      )) {
        for (const control of viewport.querySelectorAll(selector)) {
          const element = tapped(control);
          // Points off the screen hit nothing.
          element.scrollIntoView({ block: 'center', inline: 'center' });
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          if (
            rect.width === 0 ||
            rect.height === 0 ||
            style.visibility === 'hidden' ||
            (control as HTMLElement).closest('[inert], [aria-hidden="true"]')
          ) {
            continue;
          }
          // A link in a line of text.
          if (control.matches('a') && style.display === 'inline') {
            continue;
          }
          // Probe around the middle: a finger 22px away still hits it.
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          const half = size / 2 - 1;
          const hits = [
            [x, y - half],
            [x, y + half],
            [x - half, y],
            [x + half, y],
          ].every(([px, py]) => {
            const hit = document.elementFromPoint(px, py);
            return hit != null && (element === hit || element.contains(hit));
          });
          if (!hits) {
            const name =
              control.getAttribute('aria-label') ??
              control.textContent?.trim().slice(0, 30) ??
              '';
            found.push(
              `${control.tagName.toLowerCase()} "${name}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
            );
          }
        }
      }
      return found;
    });

    const key = `phone tap-target ${story}`;
    const problems: Problems =
      small.length > 0 ? { 'tap-target': small.length } : {};
    if (process.env.UPDATE_KNOWN_PROBLEMS) {
      saveProblems(key, problems);
      return;
    }
    const known = knownProblems[key]?.['tap-target'] ?? 0;
    expect(
      small.length,
      `Small tap targets (known: ${known}):\n${small.join('\n')}`,
    ).toBeLessThanOrEqual(known);
  });
}
