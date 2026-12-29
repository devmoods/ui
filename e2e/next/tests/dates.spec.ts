// Calendar and DateRangeCalendar, with the server in Pacific/Kiritimati
// (see playwright.config.ts).
//
// React in production does not report attributes that differ between the
// server and the browser, and does not fix them. So `data-date` is checked by
// using the calendar, not by looking for a hydration error.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

import { serverTimeZone } from '../playwright.config';

test('calendars hydrate in the time zone of the server', async ({ page }) => {
  await expectCleanHydration(page, '/dates');
});

test.describe('in Europe/Oslo', () => {
  test.use({ timezoneId: 'Europe/Oslo' });

  test('arrow keys move between days after hydration (#20)', async ({
    page,
  }) => {
    // Put the browser on the same day as the server. If "today" differed,
    // React would throw #418 and render again on the client, which would
    // hide a wrong `data-date`.
    const serverDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: serverTimeZone,
    }).format(new Date());
    // 10:00 UTC is 11:00 or 12:00 in Oslo.
    await page.clock.setFixedTime(`${serverDay}T10:00:00Z`);
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const calendar = page.getByRole('grid').first();
    // The 15th, so the next day is in the same month.
    await calendar.getByRole('gridcell', { name: / 15\. / }).click();
    await page.keyboard.press('ArrowRight');

    await expect(
      calendar.getByRole('gridcell', { name: / 16\. / }),
    ).toBeFocused();
  });
});

test.describe('in Pacific/Pago_Pago', () => {
  // 25 hours behind the server, so always on another day.
  test.use({ timezoneId: 'Pacific/Pago_Pago' });

  test('calendars hydrate when the browser is on another day (#20)', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/dates');
  });
});

test.describe('in Pacific/Apia', () => {
  test.use({ timezoneId: 'Pacific/Apia' });

  test('the month where Samoa skipped a day has each day once', async ({
    page,
  }) => {
    // Samoa went from Thursday 29 to Saturday 31 December 2011.
    await page.clock.setFixedTime('2011-12-15T10:00:00Z');
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );

    for (const calendar of [0, 1]) {
      const week = page
        .getByRole('grid')
        .nth(calendar)
        .getByRole('row')
        .filter({ hasText: '29' })
        .last();

      // The week starts on Monday, so the 31st is number six.
      await expect(week.getByRole('gridcell')).toHaveText([
        '26',
        '27',
        '28',
        '29',
        '',
        '31',
        '1',
      ]);
    }
  });
});

test.describe('in Pacific/Apia, in January 2012', () => {
  test.use({ timezoneId: 'Pacific/Apia' });

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime('2012-01-15T10:00:00Z');
    await page.goto('/dates-samoa');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
  });

  test('a grid that starts on the skipped day has each day under its name', async ({
    page,
  }) => {
    for (const name of ['One day', 'Two days']) {
      const calendar = page.getByTestId(name);
      const cells = calendar.getByRole('row').first().getByRole('gridcell');
      // The names of the weekdays are before the grid, or first in it.
      const weekdays = calendar.getByText(
        /^(Fri?|Sa?t?|Su?n?|Mo?n?|Tu?e?|We?d?|Th?u?)$/,
      );

      await expect(weekdays).toHaveText([
        /^F/,
        /^S/,
        /^S/,
        /^M/,
        /^T/,
        /^W/,
        /^T/,
      ]);
      // 1 January 2012 was a Sunday.
      await expect(cells).toHaveText(['', '31', '1', '2', '3', '4', '5']);
    }
  });

  test('the arrow keys go past the skipped day', async ({ page }) => {
    for (const name of ['One day', 'Two days']) {
      const calendar = page.getByTestId(name);
      const day = (date: RegExp) =>
        calendar.getByRole('gridcell', { name: date });

      // Up from the Friday after it.
      await day(/January 6, 2012/).focus();
      await page.keyboard.press('ArrowUp');

      await expect(day(/December 29, 2011/)).toBeFocused();

      await page.keyboard.press('ArrowRight');

      await expect(day(/December 31, 2011/)).toBeFocused();

      await page.keyboard.press('ArrowLeft');

      await expect(day(/December 29, 2011/)).toBeFocused();
    }
  });
});

test('what is on the page follows the machine to a new time zone', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium can change the zone');

  // Not the zone of the config, as Playwright holds on to it.
  const context = await browser.newContext({ timezoneId: undefined });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  const travelTo = async (timezoneId: string) => {
    // One zone has to be taken away before the next is set.
    await session.send('Emulation.setTimezoneOverride', { timezoneId: '' });
    await session.send('Emulation.setTimezoneOverride', { timezoneId });
  };
  await travelTo('Europe/Oslo');
  await page.clock.setFixedTime('2026-10-21T10:00:00Z');
  await page.goto('/travel');
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === 'true',
  );
  const day = page.getByLabel('Day', { exact: true });
  const trip = page.getByLabel('Trip', { exact: true });

  await expect(day).toHaveValue('20.10.2026');

  await travelTo('America/Los_Angeles');
  // The time is read again when the user comes back to the tab.
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );

  await expect(page.getByTestId('time')).toHaveAttribute(
    'title',
    /^October 19, 2026/,
  );

  await page.getByRole('button', { name: 'Render' }).click();

  await expect(day).toHaveValue('19.10.2026');
  await expect(trip).toHaveValue('19.10.2026 – 24.10.2026');

  // The form sends the days that are shown.
  await page.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByTestId('sent')).toHaveText(
    '2026-10-19 2026-10-19 2026-10-24',
  );

  // And the calendar gives the day that is clicked.
  await page.getByRole('gridcell').filter({ hasText: /^22$/ }).click();

  await expect(page.getByTestId('picked')).toHaveText('Thu Oct 22 2026');

  await context.close();
});

test.describe('in Africa/Cairo', () => {
  test.use({ timezoneId: 'Africa/Cairo' });

  test('the month where summer time starts at midnight has all its days', async ({
    page,
  }) => {
    // 24 April 2026 starts at 01:00.
    await page.clock.setFixedTime('2026-04-10T10:00:00Z');
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );

    for (const calendar of [0, 1]) {
      await expect(
        page.getByRole('grid').nth(calendar).getByRole('gridcell'),
      ).toHaveCount(42);
    }
  });
});

test('a prerendered calendar hydrates on a later day (#20)', async ({
  page,
}) => {
  // The page was rendered by `next build`. Open it two days later.
  await page.clock.setFixedTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
  await expectCleanHydration(page, '/dates-static');
});

test('a prerendered calendar hydrates on the same day', async ({ page }) => {
  await expectCleanHydration(page, '/dates-static');
});

test.describe('layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const size = async (page: Page) => {
    const box = (await page
      .getByRole('group', { name: 'Calendar' })
      .boundingBox())!;
    return { width: Math.round(box.width), height: Math.round(box.height) };
  };

  test('the calendar has the same size before and after hydration', async ({
    page,
  }) => {
    // November 2026 has six weeks, with Monday first.
    await page.clock.setFixedTime('2026-11-15T12:00:00Z');
    // Without JavaScript, the server HTML stays.
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/dates');

    await expect(page.getByRole('group', { name: 'Calendar' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    const before = await size(page);

    await page.unroute('**/*.js');
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );

    await expect(page.getByRole('grid').first()).toBeVisible();

    expect(await size(page)).toEqual(before);
  });

  test('the calendar keeps its size when the month changes', async ({
    page,
  }) => {
    // Months with four, five and six weeks, and short and long names.
    await page.clock.setFixedTime('2026-01-15T12:00:00Z');
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const calendar = page.getByRole('group', { name: 'Calendar' });
    // As narrow as it gets, so the month name sets the width, like in a
    // date picker below a narrow input.
    await calendar.evaluate((element) => {
      element.parentElement!.style.width = '0px';
    });
    const first = await size(page);

    for (let month = 0; month < 12; month++) {
      await calendar.getByRole('button', { name: 'Next month' }).click();

      expect(await size(page)).toEqual(first);
    }
  });

  test.describe('on a wide screen', () => {
    test.use({ viewport: { width: 1280, height: 900 } });

    test('the calendar stops at 21rem', async ({ page }) => {
      await page.goto('/dates');
      await page.waitForFunction(
        () => document.documentElement.dataset.hydrated === 'true',
      );

      // 7 days of 48px. Before, it filled the page, with 100px+ days.
      expect((await size(page)).width).toBe(336);
    });

    test('a long caption wraps, and does not make the calendar wider', async ({
      page,
    }) => {
      // A month with a short name, so the caption is the widest part.
      await page.clock.setFixedTime('2026-05-15T12:00:00Z');
      await page.goto('/dates');
      await page.waitForFunction(
        () => document.documentElement.dataset.hydrated === 'true',
      );
      const box = (await page
        .getByRole('group', { name: 'Delivery day' })
        .boundingBox())!;

      expect(Math.round(box.width)).toBe(336);
    });

    test('an open date picker does not take clicks beside it', async ({
      page,
    }) => {
      await page.goto('/dates');
      await page.waitForFunction(
        () => document.documentElement.dataset.hydrated === 'true',
      );
      // The input is as wide as the page, and the popup only 21rem. With
      // the input at the top, the popup opens below it, next to the button.
      // A click in the input opens the popup and keeps focus there, so the
      // page does not scroll after the button is measured.
      const input = page.getByLabel('Date', { exact: true });
      await input.evaluate((element) =>
        element.scrollIntoView({ block: 'start' }),
      );
      await input.click();
      const popup = page.getByRole('dialog');

      await expect(popup.getByRole('grid')).toBeVisible();

      const popupBox = (await popup.boundingBox())!;
      const buttonBox = (await page
        .getByRole('button', { name: 'Clicked 0' })
        .boundingBox())!;

      expect(popupBox.y + popupBox.height).toBeGreaterThan(buttonBox.y);
      expect(popupBox.x + popupBox.width).toBeLessThan(buttonBox.x);

      // One real click at the middle of the button, with no retries.
      await page.mouse.click(
        buttonBox.x + buttonBox.width / 2,
        buttonBox.y + buttonBox.height / 2,
      );

      await expect(
        page.getByRole('button', { name: 'Clicked 1' }),
      ).toBeVisible();
    });
  });

  test.describe('on a small phone', () => {
    test.use({ viewport: { width: 320, height: 700 } });

    for (const [picker, button] of [
      ['date picker', 'Choose date'],
      ['date range picker', 'Choose dates'],
    ]) {
      test(`the ${picker} popup fits, with days of about 44px`, async ({
        page,
      }) => {
        await page.goto('/dates');
        await page.waitForFunction(
          () => document.documentElement.dataset.hydrated === 'true',
        );
        await page.getByRole('button', { name: button, exact: true }).click();
        const popup = page.getByRole('dialog');

        await expect(popup.getByRole('grid')).toBeVisible();

        const box = (await popup.boundingBox())!;

        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(320);

        // Before, the popup was as narrow as the month name, with 32px days.
        const day = (await popup
          .getByRole('gridcell', { name: / 15\. / })
          .boundingBox())!;

        expect(day.width).toBeGreaterThanOrEqual(40);
      });
    }

    test('a long caption wraps inside a narrow parent', async ({ page }) => {
      await page.clock.setFixedTime('2026-05-15T12:00:00Z');
      await page.goto('/dates');
      await page.waitForFunction(
        () => document.documentElement.dataset.hydrated === 'true',
      );
      await page.getByTestId('caption-parent').evaluate((element) => {
        element.style.width = '250px';
      });
      const box = (await page
        .getByRole('group', { name: 'Delivery day' })
        .boundingBox())!;

      expect(Math.round(box.width)).toBe(250);

      // The long booking reference breaks too, and stays inside.
      const caption = page
        .getByRole('group', { name: 'Delivery day' })
        .getByText(/Booking reference/);
      const { scrollWidth, clientWidth } = await caption.evaluate(
        (element) => ({
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
        }),
      );

      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  });

  test.describe('on a short phone screen', () => {
    // Like a phone with the keyboard open.
    test.use({ viewport: { width: 390, height: 500 } });

    for (const [picker, name] of [
      ['date', 'Date'],
      ['date range', 'Period'],
    ]) {
      test(`the ${picker} popup does not cover the field`, async ({ page }) => {
        await page.goto('/dates');
        await page.waitForFunction(
          () => document.documentElement.dataset.hydrated === 'true',
        );
        const input = page.getByRole('combobox', { name, exact: true });
        await input.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        await input.click();
        // The two popups have other names, so find the one this field opens.
        const popup = page.locator(
          `[id="${await input.getAttribute('aria-controls')}"]`,
        );

        await expect(popup.getByRole('grid')).toBeVisible();

        const field = (await input.boundingBox())!;
        const box = (await popup.boundingBox())!;
        const below = box.y >= field.y + field.height;
        const above = box.y + box.height <= field.y;

        expect(below || above).toBe(true);

        // A tap on the text reaches the field, not a day.
        const hit = await page.evaluate(
          ([x, y]) => document.elementFromPoint(x, y)?.tagName,
          [field.x + 40, field.y + field.height / 2],
        );

        expect(hit).toBe('INPUT');
        // The popup stays inside the screen, and its days scroll.
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(500);
      });

      test(`ArrowDown shows the focused day in the ${picker} popup`, async ({
        page,
      }) => {
        await page.goto('/dates');
        await page.waitForFunction(
          () => document.documentElement.dataset.hydrated === 'true',
        );
        const input = page.getByRole('combobox', { name, exact: true });
        await input.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        await input.click();
        const popup = page.locator(
          `[id="${await input.getAttribute('aria-controls')}"]`,
        );
        // A day in the last week, below the room the popup has.
        await input.fill(
          name === 'Date' ? '2026-11-30' : '2026-11-30 - 2026-11-30',
        );
        const scrollY = await page.evaluate(() => window.scrollY);
        await page.keyboard.press('ArrowDown');

        const focused = page.locator(':focus');

        await expect(focused).toHaveAccessibleName(/30\. november/);
        await expect
          .poll(async () => {
            const day = (await focused.boundingBox())!;
            const box = (await popup.boundingBox())!;
            return day.y >= box.y && day.y + day.height <= box.y + box.height;
          })
          .toBe(true);
        // Only the popup scrolls, not the page.
        expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
      });

      test(`a click on a day at the edge of the ${picker} popup picks it`, async ({
        page,
      }) => {
        await page.goto('/dates');
        await page.waitForFunction(
          () => document.documentElement.dataset.hydrated === 'true',
        );
        const input = page.getByRole('combobox', { name, exact: true });
        await input.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        await input.click();
        const popup = page.locator(
          `[id="${await input.getAttribute('aria-controls')}"]`,
        );
        await input.fill(
          name === 'Date' ? '2026-11-30' : '2026-11-30 - 2026-11-30',
        );
        await page.keyboard.press('ArrowDown');

        await expect(page.locator(':focus')).toHaveAccessibleName(
          /30\. november/,
        );

        // The popup scrolls so the middle of the 25th is just above its
        // bottom edge, inside its padding.
        const target = popup.getByRole('gridcell', { name: / 25\. november / });
        await popup.evaluate(
          (element, day) => {
            const box = element.getBoundingClientRect();
            const rect = day!.getBoundingClientRect();
            element.scrollTop += rect.top + rect.height / 2 - (box.bottom - 4);
          },
          await target.elementHandle(),
        );
        const day = (await target.boundingBox())!;
        const box = (await popup.boundingBox())!;
        await page.mouse.click(day.x + day.width / 2, box.y + box.height - 4);

        if (name === 'Date') {
          await expect(input).toHaveValue('25.11.2026');
        } else {
          await expect(target).toHaveAccessibleName(/range start/);
        }
      });
    }
  });

  test('Tab after typing in the date range field goes on, also after a day was picked', async ({
    page,
  }) => {
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const input = page.getByRole('combobox', { name: 'Period' });
    await input.click();
    const popup = page.getByRole('dialog', { name: 'Period' });
    // The calendar has been used: a start day is picked.
    await popup.getByRole('gridcell', { name: / 22\. oktober / }).click();
    await input.click();
    await input.fill('2026-11-25');
    await page.keyboard.press('Tab');

    await expect(popup).toBeHidden();
    // The app is in nb-NO, so the field writes the dates that way.
    await expect(input).toHaveValue('25.11.2026 – 25.11.2026');
    expect(
      await page.evaluate(
        () => !!document.activeElement?.closest('[role=dialog]'),
      ),
    ).toBe(false);
  });

  test('Tab and Shift+Tab out of the calendar go to the field', async ({
    page,
  }) => {
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );

    for (const name of ['Date', 'Period']) {
      const input = page.getByRole('combobox', { name, exact: true });
      await input.click();
      const popup = page.locator(
        `[id="${await input.getAttribute('aria-controls')}"]`,
      );
      await input.press('ArrowDown');

      await expect(popup.locator('[role="gridcell"]:focus')).toHaveCount(1);

      await page.keyboard.press('Tab');

      await expect(popup).toBeHidden();
      await expect(input).toBeFocused();

      await input.press('ArrowDown');

      await expect(popup.locator('[role="gridcell"]:focus')).toHaveCount(1);

      await popup.getByRole('button', { name: 'Previous month' }).focus();
      await page.keyboard.press('Shift+Tab');

      await expect(input).toBeFocused();

      await input.press('Escape');
    }
  });

  test('Tab after typing in the date field goes on, also after the calendar was used', async ({
    page,
  }) => {
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const input = page.getByRole('combobox', { name: 'Date', exact: true });
    await input.click();
    const popup = page.locator(
      `[id="${await input.getAttribute('aria-controls')}"]`,
    );
    // The calendar has been used: it shows the next month.
    await popup.getByRole('button', { name: 'Next month' }).click();
    await input.click();
    await input.fill('2026-11-25');
    await page.keyboard.press('Tab');

    await expect(popup).toBeHidden();
    // The app is in nb-NO, so the field writes the date that way.
    await expect(input).toHaveValue('25.11.2026');
    expect(
      await page.evaluate(
        () => !!document.activeElement?.closest('[role=dialog]'),
      ),
    ).toBe(false);
  });
});

test.describe('with touch', () => {
  test.use({
    // Shorter than the page, so it can scroll.
    viewport: { width: 390, height: 500 },
    hasTouch: true,
    isMobile: true,
  });

  // Playwright can only tap, so the drag is sent over CDP (Chromium).
  async function drag(
    page: Page,
    from: { x: number; y: number },
    to: { x: number; y: number },
  ) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [from],
    });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          {
            x: from.x + ((to.x - from.x) * i) / 10,
            y: from.y + ((to.y - from.y) * i) / 10,
          },
        ],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  }

  async function openCalendar(page: Page) {
    // The 16th in the time zone of the browser, in the middle of October.
    await page.clock.setFixedTime('2026-10-15T12:00:00Z');
    await page.goto('/dates');
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === 'true',
    );
    const calendar = page.getByRole('grid').first();

    await expect(calendar).toHaveAccessibleName(/oktober 2026/);

    const box = (await calendar.boundingBox())!;
    return {
      calendar,
      center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      box,
    };
  }

  test('a swipe to the left on the days shows the next month', async ({
    page,
  }) => {
    const { calendar, box, center } = await openCalendar(page);

    await drag(
      page,
      { x: box.x + box.width - 20, y: center.y },
      { x: box.x + 20, y: center.y },
    );

    await expect(calendar).toHaveAccessibleName(/november 2026/);
    // The month before and after are gone again.
    await expect(calendar.locator('[inert]')).toHaveCount(0);
  });

  test('a drag up on the days scrolls the page', async ({ page }) => {
    const { calendar, center } = await openCalendar(page);
    const scrollY = await page.evaluate(() => window.scrollY);

    await drag(page, center, { x: center.x, y: center.y - 200 });

    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(scrollY + 100);
    await expect(calendar).toHaveAccessibleName(/oktober 2026/);
  });
});
