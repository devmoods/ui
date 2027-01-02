import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration, openKeyboard } from './helpers';

const HEIGHT = 700;
// 42px, and a line of 14px for the name.
const BAR = 56;
const HOME_INDICATOR = 34;
const KEYBOARD = 300;

test.use({ viewport: { width: 390, height: HEIGHT } });

const bar = (page: Page) =>
  page.getByRole('navigation', { name: 'Main pages', includeHidden: true });

const boxOf = async (locator: Locator) => {
  const { y, height } = (await locator.boundingBox())!;

  return { top: Math.round(y), bottom: Math.round(y + height) };
};

test.describe('when the window scrolls', () => {
  const scrollToEnd = (page: Page) =>
    page.evaluate(() =>
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: 'instant',
      }),
    );

  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-tab-bar');
  });

  test('it stays at the bottom, and the last row is clear of it', async ({
    page,
  }) => {
    const atBottom = { top: HEIGHT - BAR, bottom: HEIGHT };

    expect(await boxOf(bar(page))).toEqual(atBottom);

    await scrollToEnd(page);

    expect(await boxOf(bar(page))).toEqual(atBottom);

    const last = await boxOf(
      page.getByRole('link', { name: 'Note 40', exact: true }),
    );

    expect(last.bottom).toBeLessThanOrEqual(HEIGHT - BAR);
  });

  test('it is at the bottom of a short page, which does not scroll', async ({
    page,
  }) => {
    await page.getByText('Few notes').click();

    await expect(page.getByRole('link', { name: 'Note 3' })).toHaveCount(0);

    expect((await boxOf(bar(page))).bottom).toBe(HEIGHT);

    const extra = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );

    expect(extra).toBe(0);
  });

  test('each link gets the tap at its center, and a long name is cut', async ({
    page,
  }) => {
    const links = bar(page).getByRole('link');

    for (const link of await links.all()) {
      const box = (await link.boundingBox())!;

      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);

      // Throws when something lies over it.
      await link.click({ trial: true });
    }

    const widths = await bar(page).evaluate((element) => [
      element.scrollWidth,
      element.clientWidth,
    ]);

    expect(widths[0]).toBe(widths[1]);
  });

  test('it is away while a text field has focus', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search' });

    // A checkbox opens no keyboard.
    await page.getByRole('checkbox', { name: 'Few notes' }).focus();

    await expect(bar(page)).toBeVisible();

    await search.focus();

    await expect(bar(page)).toBeHidden();

    await search.blur();

    await expect(bar(page)).toBeVisible();
    await expect.poll(async () => (await boxOf(bar(page))).bottom).toBe(HEIGHT);
  });

  test('Tab does not reach it while it slides away', async ({ page }) => {
    // Hold the slide, so the test does not depend on speed.
    await page.addStyleTag({
      content:
        '* { transition-delay: 60s !important; transition-duration: 60s !important; }',
    });
    await page.getByRole('textbox', { name: 'Search' }).focus();

    const gotFocus = await bar(page)
      .locator('a')
      .first()
      .evaluate((element: HTMLElement) => {
        element.focus({ preventScroll: true });
        return document.activeElement === element;
      });

    await expect(bar(page)).toHaveCSS('visibility', 'visible');
    expect(gotFocus).toBe(false);
  });

  test('a link that gets focus is not behind it', async ({ page }) => {
    // Safari does not go to links with Tab.
    await page.getByRole('checkbox', { name: 'Few notes' }).press('Shift');

    for (const name of ['Note 11', 'Note 12', 'Note 13', 'Note 14']) {
      const link = page.getByRole('link', { name, exact: true });
      await link.focus();

      await expect
        .poll(async () => (await boxOf(link)).bottom)
        .toBeLessThanOrEqual(HEIGHT - BAR);
    }
  });

  test('it does not show on a larger screen, and makes no room', async ({
    page,
  }) => {
    /** How much higher than the page what is around it is. */
    const room = () =>
      page.evaluate(() => {
        const main = document.querySelector('main')!;

        return main.parentElement!.offsetHeight - main.offsetHeight;
      });

    expect(await room()).toBe(BAR);

    await page.setViewportSize({ width: 800, height: HEIGHT });

    await expect(bar(page)).toBeHidden();
    expect(await room()).toBe(0);

    await page.getByText('Only on large screens').click();

    await expect(bar(page)).toBeVisible();
    expect(await room()).toBe(BAR);

    await page.setViewportSize({ width: 390, height: HEIGHT });

    await expect(bar(page)).toBeHidden();
  });
});

test.describe('in the first view of a navigation stack', () => {
  const ROOM = BAR + HOME_INDICATOR;
  const atBottom = { top: HEIGHT - ROOM, bottom: HEIGHT };

  const view = (page: Page) =>
    page.locator('[data-dmk-navigation-view]').first();

  const open = (page: Page, name: string) =>
    bar(page).getByRole('button', { name }).click();

  /** How much the view can scroll. */
  const extra = (page: Page) =>
    view(page).evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    );

  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-tab-bar/stack');
  });

  for (const top of [0, 500, 100_000]) {
    test(`it stays at the bottom with a button over it, scrolled to ${top}`, async ({
      page,
    }) => {
      await view(page).evaluate((element, y) => element.scrollTo(0, y), top);

      expect(await boxOf(bar(page))).toEqual(atBottom);

      const button = await boxOf(page.getByRole('button', { name: 'New' }));

      expect(button.bottom).toBe(HEIGHT - ROOM - 16);
    });
  }

  test('a short page fills the rest, and does not scroll', async ({ page }) => {
    await open(page, 'Short');

    await expect(page.getByText('Nothing here')).toBeVisible();

    expect(await boxOf(bar(page))).toEqual(atBottom);
    expect(await extra(page)).toBe(0);
  });

  test('it is at the bottom of a short view without a MobilePage', async ({
    page,
  }) => {
    await open(page, 'Plain');

    await expect(page.getByText('Only a text')).toBeVisible();

    expect(await boxOf(bar(page))).toEqual(atBottom);
    expect(await extra(page)).toBe(0);
  });

  test('a page is as tall as the screen where the bar does not show', async ({
    page,
  }) => {
    await open(page, 'Short');
    const short = page.locator('section', { hasText: 'Nothing here' });

    await expect
      .poll(() =>
        short.evaluate((element: HTMLElement) => element.offsetHeight),
      )
      .toBe(HEIGHT - ROOM);

    await page.setViewportSize({ width: 800, height: HEIGHT });

    await expect(bar(page)).toBeHidden();
    await expect
      .poll(() =>
        short.evaluate((element: HTMLElement) => element.offsetHeight),
      )
      .toBe(HEIGHT);
  });

  test('the link keeps focus when it shows another page', async ({ page }) => {
    const link = bar(page).getByRole('button', { name: 'Short' });
    await link.focus();

    await page.keyboard.press('Enter');

    await expect(page.getByText('Nothing here')).toBeVisible();
    await expect(link).toBeFocused();
    await expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('a page that opens covers it', async ({ page }) => {
    await page.getByRole('button', { name: 'Open' }).click();

    await expect(page.getByText('One row')).toBeVisible();

    const isCovered = () =>
      page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('nav') === null,
        [195, HEIGHT - 50],
      );

    await expect.poll(isCovered).toBe(true);
    await expect(bar(page).locator('button').first()).not.toBeFocused();

    await page.getByRole('button', { name: 'Back' }).click();

    await expect.poll(isCovered).toBe(false);
  });

  test('it stays over every page when it is after the stack', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Keep the bar' }).click();
    await page.getByRole('button', { name: 'Open' }).click();

    await expect(page.getByText('One row')).toBeVisible();

    expect(await boxOf(bar(page))).toEqual(atBottom);

    // Throws when something lies over it.
    await bar(page).getByRole('button', { name: 'Short' }).click({
      trial: true,
    });

    const sizes = await page.evaluate(() => {
      const views = document.querySelectorAll('[data-dmk-navigation-view]');

      return {
        extra: document.documentElement.scrollHeight - window.innerHeight,
        viewBottom: [...views].at(-1)!.getBoundingClientRect().bottom,
        pageHeight: views[1].querySelector('section')!.offsetHeight,
      };
    });

    expect(sizes).toEqual({
      extra: 0,
      viewBottom: HEIGHT - ROOM,
      pageHeight: HEIGHT - ROOM,
    });
  });

  test('the room stays while the user types at the end of a page', async ({
    page,
  }) => {
    const field = page.getByRole('textbox', { name: 'Last' });
    await view(page).evaluate((element) => element.scrollTo(0, 100_000));
    const before = await boxOf(field);

    await field.focus();

    await expect(bar(page)).toBeHidden();
    expect(await boxOf(field)).toEqual(before);
  });

  for (const [name, label] of [
    ['Toolbar', 'Comment'],
    ['Chat', 'Message'],
  ]) {
    test(`${name}: the toolbar is right over it, and at the bottom while the user types`, async ({
      page,
    }) => {
      await open(page, name);

      const field = page.getByRole('textbox', { name: label });
      const toolbar = page.locator('section > div').last();

      for (const top of [0, 100_000]) {
        await view(page).evaluate((element, y) => element.scrollTo(0, y), top);

        expect((await boxOf(toolbar)).bottom).toBe(HEIGHT - ROOM);
        expect(await boxOf(bar(page))).toEqual(atBottom);
      }

      await field.focus();

      await expect(bar(page)).toBeHidden();
      expect((await boxOf(toolbar)).bottom).toBe(HEIGHT);
    });
  }

  test('a page that scrolls inside itself does not make the view scroll', async ({
    page,
  }) => {
    await open(page, 'Chat');

    await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();

    expect(await extra(page)).toBe(0);

    await page.getByRole('textbox', { name: 'Message' }).focus();

    expect(await extra(page)).toBe(0);
  });
});

for (const [name, path, tab, label] of [
  ['in the window', '/mobile-tab-bar/toolbar', null, 'Comment'],
  ['in a stack', '/mobile-tab-bar/stack', 'Toolbar', 'Comment'],
  ['in a stack, in a chat', '/mobile-tab-bar/stack', 'Chat', 'Message'],
] as const) {
  test(`a toolbar is right over the keyboard, with no room for the home indicator: ${name}`, async ({
    page,
  }) => {
    await expectCleanHydration(page, path);

    if (tab) {
      await bar(page).getByRole('button', { name: tab }).click();
    }
    const field = page.getByRole('textbox', { name: label });
    const toolbar = page.locator('section > div').last();

    await expect
      .poll(async () => (await boxOf(toolbar)).bottom)
      .toBe(HEIGHT - BAR - HOME_INDICATOR);

    await field.focus();
    await openKeyboard(page, KEYBOARD);

    await expect
      .poll(async () => (await boxOf(toolbar)).bottom)
      .toBe(HEIGHT - KEYBOARD);
    await expect(toolbar).toHaveCSS('padding-bottom', '8px');
    await expect(bar(page)).toBeHidden();

    await field.blur();
    await openKeyboard(page, 0);

    await expect
      .poll(async () => (await boxOf(toolbar)).bottom)
      .toBe(HEIGHT - BAR - HOME_INDICATOR);
  });
}

test('a FloatingBar with the field is as far over the keyboard as without it', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-tab-bar/stack');
  await bar(page).getByRole('button', { name: 'Filter' }).click();
  const field = page.getByRole('textbox', { name: 'Filter rows' });
  const floating = page.getByRole('navigation', { name: 'Filter' });

  await expect
    .poll(async () => (await boxOf(floating)).bottom)
    .toBe(HEIGHT - BAR - HOME_INDICATOR - 16);

  await field.focus();
  await openKeyboard(page, KEYBOARD);

  await expect(bar(page)).toBeHidden();
  await expect
    .poll(async () => (await boxOf(floating)).bottom)
    .toBe(HEIGHT - KEYBOARD - 16);

  // Also at the end of the page.
  await page
    .locator('[data-dmk-navigation-view]')
    .evaluate((element) => element.scrollTo(0, 100_000));

  await expect
    .poll(async () => (await boxOf(floating)).bottom)
    .toBe(HEIGHT - KEYBOARD - 16);
});

for (const isLate of [false, true]) {
  test(`it makes no room in a Modal when it is right in the body${isLate ? ', after the modal' : ''}`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/mobile-tab-bar/body');
    await page.evaluate((isLast) => {
      document.documentElement.style.setProperty('--safe-area-bottom', '34px');

      // Where React puts it when the app shows it later.
      if (isLast) {
        document.body.append(
          document.querySelector('nav[aria-label="Main pages"]')!
            .parentElement!,
        );
      }
    }, isLate);
    await page.getByRole('button', { name: 'Open' }).click();
    const floating = page.getByRole('navigation', { name: 'Note' });

    await expect(floating).toBeVisible();

    const values = await floating.evaluate((element) => {
      const style = getComputedStyle(element);

      return {
        room: style.getPropertyValue('--MobileTabBar-room').trim() || '0px',
        safeArea: style.getPropertyValue('--safe-area-bottom').trim(),
      };
    });

    expect(values.room).toBe('0px');

    // Over the home indicator, and not over a tab bar.
    await expect
      .poll(async () => {
        const { bottom } = await boxOf(floating);

        return HEIGHT - bottom;
      })
      .toBeLessThan(BAR);
  });
}

test('a link that gets focus is not behind a toolbar over it', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-tab-bar/toolbar');
  const toolbar = page.locator('section > div').last();
  const links = page.locator('section').getByRole('link');

  // The links get focus like from the keyboard. Safari does not go to them with
  // Tab.
  await page.keyboard.press('Shift');

  for (const link of (await links.all()).slice(0, 20)) {
    await link.focus();

    await expect
      .poll(async () => (await boxOf(link)).bottom - (await boxOf(toolbar)).top)
      .toBeLessThanOrEqual(0);
  }
});
