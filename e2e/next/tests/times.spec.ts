// TimePicker in locales that write 12 hours in different ways (#165). The
// field text comes from `Intl` on the server, and must be the same in the
// browser.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// 14:30 in each locale on the page.
const timeLocales = {
  'en-US': '2:30 PM',
  'ko-KR': '오후 2:30',
  'zh-TW': '下午2:30',
  'es-MX': '2:30 p.m.',
  'ar-EG': '2:30 م',
};

// The margin of the page, left of the fields.
const margin = 6;

/** Room to scroll, also under the last field. */
const addRoomBelow = (page: Page) =>
  page.evaluate(() => {
    document.body.style.paddingBottom = '1500px';
  });

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/** Drags a finger up or down, and lifts it when it stands still. */
async function dragFinger(page: Page, x: number, from: number, to: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });

  await touch('touchStart', from);
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', from + ((to - from) * step) / 10);
  }

  // Else the page goes on scrolling.
  await page.waitForTimeout(150);
  await touch('touchEnd');
}

const clockButton = (field: Locator) =>
  field.locator('xpath=following::button[@aria-label="Choose time"][1]');

/** The space between the field and the popup below it. */
async function gapBelow(field: Locator, popup: Locator) {
  const input = (await field.boundingBox())!;
  const box = (await popup.boundingBox())!;

  return Math.round(box.y - (input.y + input.height));
}

test('the server renders the time as the locale writes it', async ({
  page,
}) => {
  // Without JavaScript, the server HTML stays.
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});

test('the times hydrate without a difference', async ({ page }) => {
  await expectCleanHydration(page, '/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});

test.describe('phone pickers', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test('the picker width applies to the whole control', async ({ page }) => {
    await expectCleanHydration(page, '/times');
    for (const field of await page.locator('[data-sized] > *').all()) {
      expect((await field.boundingBox())!.width).toBeCloseTo(180);
    }
  });

  // A finger that scrolls starts with a press, which used to close the time
  // picker but not the calendar.
  for (const name of ['Date', 'en-US']) {
    test(`a popup stays open by its field while a finger scrolls the page, and a tap outside closes it (${name})`, async ({
      page,
    }) => {
      await expectCleanHydration(page, '/times');
      await addRoomBelow(page);
      const field = page.getByRole('combobox', { name, exact: true });
      const dialog = page.getByRole('dialog');

      await field.tap();

      await expect(dialog).toBeVisible();

      const gapBefore = await gapBelow(field, dialog);

      await dragFinger(page, margin, 800, 700);

      expect(await scrollY(page)).toBeGreaterThan(40);
      await expect(dialog).toBeVisible();
      await expect(field).toBeFocused();
      await expect.poll(() => gapBelow(field, dialog)).toBe(gapBefore);

      await page.touchscreen.tap(margin, 800);

      await expect(dialog).toBeHidden();
    });
  }

  test('the time picker opens above the field when there is no room below', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    await addRoomBelow(page);
    const field = page.getByRole('combobox', { name: 'ar-EG' });
    const dialog = page.getByRole('dialog');
    await field.evaluate((element) =>
      element.scrollIntoView({ block: 'end', behavior: 'instant' }),
    );
    const scrollBefore = await scrollY(page);

    await clockButton(field).tap();

    await expect(
      dialog.getByRole('option', { name: '2', exact: true }),
    ).toBeFocused();

    const popup = (await dialog.boundingBox())!;

    expect(popup.y).toBeGreaterThanOrEqual(0);
    expect(popup.y + popup.height).toBeLessThanOrEqual(
      (await field.boundingBox())!.y,
    );
    // Focus in the picker does not move the page.
    expect(await scrollY(page)).toBe(scrollBefore);
  });

  for (const how of ['the button', 'a key after a tap in the picker']) {
    test(`the focused time stays in view when a scroll makes the picker shorter (focus moved with ${how})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 390 });
      await expectCleanHydration(page, '/times');
      await addRoomBelow(page);
      const field = page.getByRole('combobox', { name: 'Saved' });
      const dialog = page.getByRole('dialog');
      const hour = dialog
        .getByRole('option', { name: '23', exact: true })
        .first();
      await field.evaluate((element) =>
        element.scrollIntoView({ block: 'end', behavior: 'instant' }),
      );

      if (how === 'the button') {
        await clockButton(field).tap();
      } else {
        await field.tap();
        await hour.tap();
        await field.tap();
        await page.keyboard.press('ArrowDown');
      }

      await expect(hour).toBeFocused();

      const heightBefore = (await dialog.boundingBox())!.height;
      const scrollBefore = await scrollY(page);

      await dragFinger(page, margin, 330, 185);

      await expect
        .poll(async () => (await dialog.boundingBox())!.height)
        .toBeLessThan(heightBefore);
      await expect(hour).toBeFocused();
      await expect
        .poll(async () => {
          const popup = (await dialog.boundingBox())!;
          const option = (await hour.boundingBox())!;

          return (
            option.y >= popup.y - 1 &&
            option.y + option.height <= popup.y + popup.height + 1
          );
        })
        .toBe(true);
      // Only the picker scrolled to it, not the page.
      expect(await scrollY(page)).toBeGreaterThan(scrollBefore + 80);
    });
  }

  test('a time typed after a finger scrolled the hours is saved once', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    await addRoomBelow(page);
    const field = page.getByRole('combobox', { name: 'Saved' });
    const dialog = page.getByRole('dialog');
    const hours = dialog.getByRole('listbox').first();
    await field.evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );

    await field.tap();

    await expect
      .poll(() => hours.evaluate((list) => list.scrollTop))
      .toBeGreaterThan(100);

    const list = (await hours.boundingBox())!;
    const scrollBefore = await hours.evaluate((element) => element.scrollTop);

    await dragFinger(page, list.x + list.width / 2, list.y + 50, list.y + 150);

    expect(await hours.evaluate((element) => element.scrollTop)).toBeLessThan(
      scrollBefore,
    );
    await expect(field).toBeFocused();

    await page.keyboard.press('Escape');
    await field.fill('17:45');

    await expect(dialog).toBeHidden();

    await page.getByRole('combobox', { name: 'ar-EG' }).tap();

    await expect(page.getByLabel('Saved times')).toHaveText('17:45');
    await expect(field).toHaveValue('17:45');
  });

  test('the time picker opens by a new element in the field', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    await addRoomBelow(page);
    const field = page.getByRole('combobox', { name: 'Saved' });
    const dialog = page.getByRole('dialog');

    await page.getByRole('button', { name: 'Change the element' }).tap();

    expect(await field.evaluate((element) => element.localName)).toBe(
      'textarea',
    );

    await field.evaluate((element) =>
      element.scrollIntoView({ block: 'start', behavior: 'instant' }),
    );
    await field.tap();

    await expect(dialog).toBeVisible();
    await expect.poll(() => gapBelow(field, dialog)).toBe(4);
    expect((await dialog.boundingBox())!.x).toBeCloseTo(
      (await field.boundingBox())!.x,
      0,
    );
  });

  test('time actions stay reachable beside the field in a short visual viewport', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    const field = page.getByRole('combobox', { name: 'Seconds' });
    await field.scrollIntoViewIfNeeded();
    await field.tap();
    const dialog = page.getByRole('dialog');

    await expect(dialog).toBeVisible();

    const box = (await field.boundingBox())!;
    await page.evaluate((top) => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { value: 240, configurable: true },
        width: { value: 224, configurable: true },
        offsetTop: { value: top, configurable: true },
        offsetLeft: { value: 12, configurable: true },
      });
      viewport.dispatchEvent(new Event('resize'));
    }, box.y - 8);

    await expect
      .poll(async () => {
        const popup = (await dialog.boundingBox())!;
        return (
          popup.x >= 12 &&
          popup.x + popup.width <= 236 &&
          popup.y >= box.y + box.height &&
          popup.y + popup.height <= box.y + 232
        );
      })
      .toBe(true);

    const ok = dialog.getByRole('button', { name: 'OK' });
    await ok.tap();

    await expect(dialog).toBeHidden();
  });

  test('unavailable Now has a disabled cursor', async ({ page }) => {
    await expectCleanHydration(page, '/times');
    await page.getByRole('combobox', { name: 'Closed' }).tap();
    const now = page.getByRole('button', { name: 'Now' });

    await expect(now).toBeDisabled();
    await expect(now).toHaveCSS('cursor', 'not-allowed');
  });

  test('the close target stays above search without a visible title', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/times');
    await page.getByLabel('Zone', { exact: true }).tap();
    const dialog = page.getByRole('dialog', { name: 'Zone' });
    const close = dialog.getByRole('button', { name: 'Close' });

    await expect(close).toBeVisible();
    expect(
      await close.evaluate((button) => {
        const box = button.getBoundingClientRect();
        return (
          button.parentElement!.getBoundingClientRect().bottom -
          (box.y + box.height / 2 + 22)
        );
      }),
    ).toBeGreaterThanOrEqual(0);
  });
});
