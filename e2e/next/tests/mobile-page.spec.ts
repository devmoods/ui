import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const rectOf = (element: Locator) =>
  element.evaluate((el) => {
    const { top, bottom, left, right, height } = el.getBoundingClientRect();
    return { top, bottom, left, right, height };
  });

// The keyboard in iOS covers the window and does not make it smaller. Only
// the visual viewport tells.
async function openKeyboard(
  page: Page,
  keyboard: number,
  scale = 1,
  offsetTop = 0,
) {
  await page.evaluate(
    (viewport) => {
      for (const [key, value] of Object.entries(viewport)) {
        Object.defineProperty(window.visualViewport!, key, {
          configurable: true,
          value,
        });
      }
      Object.defineProperty(window.visualViewport!, 'pageTop', {
        configurable: true,
        get: () => window.scrollY + window.visualViewport!.offsetTop,
      });
      window.visualViewport!.dispatchEvent(new Event('resize'));
    },
    { height: 844 - keyboard, offsetTop, scale },
  );
}

const tapStatusBar = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event('status-bar-tap'));
  });

// Long enough for the observers of the page to have seen the last change.
const waitForFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );

async function drag(page: Page, from: number, to: number, hold = 150) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y, id: 1 }],
    });

  await touch('touchStart', from);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', from + ((to - from) * i) / 10);
    await page.waitForTimeout(16);
  }
  // Still before it lifts, so a scroll does not fling on.
  await page.waitForTimeout(hold);
  return () => touch('touchEnd');
}

test.describe('a page that scrolls with the window', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page');
  });

  test('the large title moves to the bar, and a tap on it goes to the top', async ({
    page,
  }) => {
    const bar = page.locator('header');
    const small = bar.getByText('Messages');
    const line = () =>
      bar.evaluate((el) => getComputedStyle(el).borderBottomColor);

    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');

    const noLine = await line();

    // Under the bar, but the large title still shows.
    await page.evaluate(() => window.scrollTo(0, 10));

    await expect.poll(line).not.toBe(noLine);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');

    await page.evaluate(() => window.scrollTo(0, 400));

    await expect(small.locator('..')).toHaveCSS('opacity', '1');
    expect((await rectOf(bar)).top).toBe(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    await bar.tap();

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(small.locator('..')).toHaveCSS('opacity', '0');
    await expect.poll(line).toBe(noLine);
  });

  test('the toolbar never hides the end, also over the keyboard', async ({
    page,
  }) => {
    const toolbar = page.getByTestId('page').locator('> div').last();
    const last = page.getByText('Row 40');
    const toEnd = () =>
      page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    expect((await rectOf(toolbar)).bottom).toBe(844);

    await toEnd();

    expect((await rectOf(last)).bottom).toBeLessThanOrEqual(
      (await rectOf(toolbar)).top,
    );

    await openKeyboard(page, 336);
    await toEnd();

    expect((await rectOf(toolbar)).bottom).toBeCloseTo(508, 0);
    expect((await rectOf(last)).bottom).toBeLessThanOrEqual(
      (await rectOf(toolbar)).top,
    );

    await page.evaluate(() => window.scrollTo(0, 0));

    expect((await rectOf(toolbar)).bottom).toBeCloseTo(508, 0);

    // Pinch zoom is no keyboard.
    await openKeyboard(page, 336, 2);

    expect((await rectOf(toolbar)).bottom).toBe(844);
  });

  test('the field is over the keyboard when iOS has moved the page almost all the way', async ({
    page,
  }) => {
    const field = page.getByRole('textbox', { name: 'Reply' });
    await field.focus();

    // The user sees 306 to 814, so 30px of the page is still covered.
    await openKeyboard(page, 336, 1, 306);

    const bottom = async () => Math.round((await rectOf(field)).bottom);

    await expect.poll(bottom).toBeLessThanOrEqual(814);
    expect(await bottom()).toBeGreaterThan(790);
  });

  test('a short page fills the screen, and a pull under it refreshes', async ({
    page,
    browserName,
  }) => {
    await page.getByRole('button', { name: 'Shorter' }).tap();

    await expect(page.getByText('Row 3', { exact: true })).toBeHidden();

    expect((await rectOf(page.getByTestId('page'))).height).toBe(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844);

    test.skip(browserName !== 'chromium', 'Touch through Chrome');

    const lift = await drag(page, 600, 740);
    await lift();

    await expect(
      page.locator('main, section').getByText('Refreshed 1 times').last(),
    ).toBeVisible();
  });

  test('a link that gets focus is not behind the bars', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Safari does not Tab to links');

    const bar = page.locator('header');
    const toolbar = page.getByTestId('page').locator('> div').last();
    const focused = page.locator('a:focus');
    await page.getByRole('link', { name: 'Row 1', exact: true }).focus();

    // Far enough to go past both bars. The page can scroll smoothly.
    for (let i = 0; i < 32; i++) {
      await page.keyboard.press('Tab');
      const { top } = await rectOf(toolbar);

      await expect
        .poll(async () => (await rectOf(focused)).bottom)
        .toBeLessThanOrEqual(top);
    }
    for (let i = 0; i < 32; i++) {
      await page.keyboard.press('Shift+Tab');
      const { bottom } = await rectOf(bar);

      await expect
        .poll(async () => (await rectOf(focused)).top)
        .toBeGreaterThanOrEqual(bottom);
    }
  });

  test('the content can be selected, and the bars can not', async ({
    page,
  }) => {
    const selected = async (element: Locator) => {
      await element.dblclick();
      return page.evaluate(() => {
        const text = String(window.getSelection());
        window.getSelection()?.empty();
        return text.trim();
      });
    };

    expect(await selected(page.getByRole('heading', { level: 1 }))).toBe('');
    expect(await selected(page.getByText('Refreshed 0 times').last())).toBe('');
    expect(await selected(page.getByText('A note'))).toBe('note');

    const field = page.getByRole('textbox', { name: 'Reply' });
    await field.tap();
    await page.keyboard.type('Hello');

    await expect(field).toHaveValue('Hello');
  });
});

for (const late of ['height and overflow', 'only overflow']) {
  test(`a page finds the box around it when its CSS comes late: ${late}`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/mobile-page');
    const box = page.getByTestId('box');
    const top = () => box.evaluate((el) => el.scrollTop);

    const scrollDown = () =>
      box.evaluate((el) => el.scrollTo({ top: 400, behavior: 'instant' }));
    if (late === 'only overflow') {
      await box.evaluate((el) => {
        el.style.height = '600px';
      });
      await waitForFrames(page);
    }

    await box.evaluate((el) => {
      el.style.height = '600px';
      el.style.overflow = 'auto';
    });
    await scrollDown();

    expect(await top()).toBe(400);
    await expect(page.getByTestId('page')).toHaveAttribute('data-title-gone');

    // The position is 0 a bit before the scroll has ended, and Chrome drops a
    // smooth scroll that starts in between.
    await box.evaluate((el) => {
      el.addEventListener('scrollend', () => {
        el.toggleAttribute('data-ended-at-top', el.scrollTop === 0);
      });
    });
    await page.locator('header').tap();

    await expect.poll(top).toBe(0);

    if (await page.evaluate(() => 'onscrollend' in window)) {
      await expect(box).toHaveAttribute('data-ended-at-top');
    }

    await scrollDown();

    expect(await top()).toBe(400);

    await tapStatusBar(page);

    await expect.poll(top).toBe(0);
  });
}

test('the bar is see-through with a blur, and can be solid', async ({
  page,
}) => {
  const look = () =>
    page
      .locator('header')
      .first()
      .evaluate((el) => {
        const { backgroundColor, backdropFilter } = getComputedStyle(el);
        return { backgroundColor, backdropFilter };
      });

  await expectCleanHydration(page, '/mobile-page');
  const blurred = await look();

  expect(blurred.backdropFilter).toContain('blur(22px)');
  expect(blurred.backgroundColor).toContain('0.86');

  await expectCleanHydration(page, '/mobile-page/sheet');

  expect(await look()).toEqual({
    backgroundColor: 'rgb(255, 255, 255)',
    backdropFilter: 'none',
  });
});

test('a tap on the status bar leaves the page under a sheet alone', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/sheet');
  // The sheet locks the page, which can also change `scrollY`.
  const top = async () => (await rectOf(page.getByText('File 60'))).top;
  await page.evaluate(() => window.scrollTo(0, 300));

  for (const [open, close] of [
    ['Sheet', 'Close'],
    ['Dialog', 'Done'],
  ]) {
    await page.getByRole('button', { name: open }).tap();
    const button = page.getByRole('dialog').getByRole('button', {
      name: close,
    });

    await expect(button).toBeVisible();

    const before = await top();

    await tapStatusBar(page);
    // Longer than a smooth scroll needs to start.
    await page.waitForTimeout(300);

    expect(await top()).toBe(before);

    await button.tap();

    await expect(page.getByRole('dialog')).toBeHidden();
  }

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);

  await tapStatusBar(page);

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('content that scrolls itself', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page/chat');
  });

  const fromEnd = (page: Page) =>
    page
      .getByRole('log')
      .evaluate((el) =>
        Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
      );

  test('the page is as tall as the screen, and stays at the end', async ({
    page,
  }) => {
    const root = page.getByTestId('page');
    const latest = page.getByRole('button', { name: 'Latest' });

    expect((await rectOf(root)).height).toBe(844);
    expect(await fromEnd(page)).toBe(0);

    await page.getByRole('button', { name: 'Send' }).tap();

    await expect(page.getByText('Message 61')).toBeInViewport();
    expect(await fromEnd(page)).toBe(0);

    await page.getByRole('button', { name: 'Picture' }).tap();

    await expect(page.getByAltText('The beach')).toHaveJSProperty(
      'complete',
      true,
    );
    await expect.poll(() => fromEnd(page)).toBe(0);

    await openKeyboard(page, 336);

    await expect.poll(() => fromEnd(page)).toBe(0);
    expect((await rectOf(page.getByRole('log'))).bottom).toBeLessThan(508);
    await expect(latest).toBeHidden();
  });

  test('it stays where the user reads, until they go back to the end', async ({
    page,
  }) => {
    const log = page.getByRole('log');
    const latest = page.getByRole('button', { name: 'Latest' });
    const top = () => log.evaluate((el) => el.scrollTop);

    await log.evaluate((el) => el.scrollBy(0, -200));

    await expect(latest).toBeVisible();

    const before = await top();
    await page.getByRole('button', { name: 'Send' }).tap();

    await expect(page.getByText('Message 61')).toBeAttached();
    expect(await top()).toBe(before);

    await latest.tap();

    await expect(latest).toBeHidden();
    await expect.poll(() => fromEnd(page)).toBe(0);

    await page.getByRole('button', { name: 'Send' }).tap();

    await expect(page.getByText('Message 62')).toBeInViewport();

    await page.getByRole('button', { name: 'Top' }).tap();

    await expect.poll(top).toBe(0);
    await expect(latest).toBeVisible();
  });

  for (const { name, reducedMotion, css } of [
    { name: 'reduced motion', reducedMotion: 'reduce', css: 'auto' },
    { name: 'motion', reducedMotion: 'no-preference', css: 'auto' },
    { name: 'smooth CSS', reducedMotion: 'no-preference', css: 'smooth' },
  ] as const) {
    test(`a message does not undo a scroll to the top, with ${name}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      const log = page.getByRole('log');
      await log.evaluate((el, value) => {
        el.style.scrollBehavior = value;
      }, css);

      // In one go, so the message comes before the browser tells about the
      // scroll.
      await page
        .getByRole('button', { name: 'Top' })
        .evaluate((button: HTMLElement) => {
          button.click();
          document.querySelector('[role="log"]')!.append('One more line');
        });

      await expect
        .poll(() => log.evaluate((el) => Math.round(el.scrollTop)))
        .toBe(0);
      await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();

      await log.evaluate((el) => el.append('And one more'));
      await page.waitForTimeout(300);

      expect(await log.evaluate((el) => el.scrollTop)).toBe(0);
      await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();
    });
  }

  for (const reads of [false, true]) {
    test(`a slow picture in a link ${reads ? 'does not move a user who reads' : 'keeps it at the end'}`, async ({
      page,
    }) => {
      const log = page.getByRole('log');
      let load = () => {};
      const loaded = new Promise<void>((resolve) => {
        load = resolve;
      });
      await page.route('**/slow-picture.svg', async (route) => {
        await loaded;
        await route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"/>',
        });
      });
      // The link is inline, so its own size stays the same.
      await log.evaluate((el) => {
        el.insertAdjacentHTML(
          'beforeend',
          '<a href="#picture"><img src="/slow-picture.svg" alt="Slow"></a>',
        );
      });
      await waitForFrames(page);

      expect(await fromEnd(page)).toBe(0);

      if (reads) {
        await log.evaluate((el) =>
          el.scrollTo({ top: 100, behavior: 'instant' }),
        );

        await expect(
          page.getByRole('button', { name: 'Latest' }),
        ).toBeVisible();
      }

      load();

      await expect
        .poll(() => page.getByAltText('Slow').evaluate((el) => el.clientHeight))
        .toBe(300);

      await waitForFrames(page);

      if (reads) {
        expect(await log.evaluate((el) => el.scrollTop)).toBe(100);
      } else {
        await expect.poll(() => fromEnd(page)).toBe(0);
      }
    });
  }

  test('it stays at the end when old lines are taken away', async ({
    page,
  }) => {
    const log = page.getByRole('log');
    // Like a terminal that keeps only the last lines, in one go.
    const change = (remove: number, add: number) =>
      log.evaluate(
        (el, count) => {
          const old = [...el.querySelectorAll('.mine')].slice(0, count.remove);
          old.forEach((line) => line.remove());
          for (let i = 0; i < count.add; i++) {
            const line = document.createElement('div');
            line.className = 'mine';
            line.textContent = 'A line';
            el.append(line);
          }
        },
        { remove, add },
      );
    await change(0, 200);

    await expect.poll(() => fromEnd(page)).toBe(0);

    // The browser can move up by itself, to keep what shows in place.
    for (const [remove, add] of [
      [3, 8],
      [5, 5],
      [8, 3],
      [2, 20],
      [10, 10],
    ]) {
      await change(remove, add);

      await expect.poll(() => fromEnd(page)).toBe(0);
    }

    await expect(page.getByRole('button', { name: 'Latest' })).toBeHidden();
  });

  test('it follows again when it was cleared', async ({ page }) => {
    const log = page.getByRole('log');
    const latest = page.getByRole('button', { name: 'Latest' });
    const hide = (hidden: boolean) =>
      log.evaluate((el, value) => {
        for (const child of el.children) {
          (child as HTMLElement).hidden = value;
        }
      }, hidden);
    await log.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));

    await expect(latest).toBeVisible();

    await hide(true);

    await expect(latest).toBeHidden();

    await hide(false);

    await expect.poll(() => fromEnd(page)).toBe(0);
    await expect(latest).toBeHidden();
  });

  test('what the user unfolds stays in place', async ({ page }) => {
    const summary = page.getByText('Older');
    const { top } = await rectOf(summary);

    await summary.tap();

    await expect(page.getByText('From last year')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Latest' })).toBeVisible();
    expect((await rectOf(summary)).top).toBe(top);
  });

  test('new content does not move the list under a finger', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch through Chrome');

    const lift = await drag(page, 400, 425);

    const distance = await fromEnd(page);

    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThan(40);

    await page.evaluate(() => {
      document.querySelector('[role="log"]')!.append('One more line');
    });

    await expect.poll(() => fromEnd(page)).toBeGreaterThan(distance);

    // Still near the end, so it follows again.
    await lift();

    await expect.poll(() => fromEnd(page)).toBe(0);
  });
});

test('content that scrolls itself keeps away from the notch', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await expectCleanHydration(page, '/mobile-page/columns');
  await page.evaluate(() => {
    for (const [side, size] of [
      ['left', 50],
      ['right', 50],
      ['bottom', 36],
    ]) {
      document.documentElement.style.setProperty(
        `--safe-area-${side}`,
        `${size}px`,
      );
    }
  });
  const mail = page.getByRole('region', { name: 'Mail' });
  const letter = page.getByRole('region', { name: 'Letter' });

  const first = await rectOf(mail.getByText('Line 1', { exact: true }));

  expect(first.left).toBe(50);
  // The notch is only on the outer side of each column.
  expect((await rectOf(letter)).left).toBe(422);
  expect((await rectOf(letter)).right).toBe(844 - 50);

  for (const area of [mail, letter]) {
    await area.evaluate((el) =>
      el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }),
    );
  }

  const last = await rectOf(mail.getByText('Line 60'));

  expect(last.bottom).toBeCloseTo(390 - 36, 0);

  // The toolbar has the room, and not the content too.
  const toolbar = await rectOf(page.getByText('Answer'));
  const lastOverToolbar = await rectOf(letter.getByText('Line 60'));

  expect(Math.abs(lastOverToolbar.bottom - toolbar.top)).toBeLessThan(1);
  expect(toolbar.bottom).toBeCloseTo(390, 0);
});

test('a hidden page is gone, and leaves the status bar to the other one', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/columns');
  const mail = page.getByRole('region', { name: 'Mail' });
  const letter = page.locator('[aria-label="Letter"]');
  const top = (area: Locator) => area.evaluate((el) => el.scrollTop);

  const scrollDown = (area: Locator) =>
    area.evaluate((el) => el.scrollTo({ top: 250, behavior: 'instant' }));
  const toggle = page.getByRole('button', { name: 'Letter' });
  // So the page with focus is not the one to scroll.
  const blur = () =>
    page.evaluate(() => (document.activeElement as HTMLElement).blur());

  await scrollDown(mail);
  await scrollDown(letter);
  await toggle.tap();
  await blur();

  await expect(letter).toBeHidden();

  await letter.evaluate((el) => (el as HTMLElement).focus());

  await expect(letter).not.toBeFocused();

  await tapStatusBar(page);

  await expect.poll(() => top(mail)).toBe(0);

  await toggle.tap();
  await blur();

  await expect(letter).toBeVisible();

  await scrollDown(mail);
  await scrollDown(letter);
  await tapStatusBar(page);

  await expect.poll(() => top(letter)).toBe(0);
  expect(await top(mail)).toBe(250);
});

test.describe('in a stack that makes room for the keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page/stack');
  });

  test('the toolbar is right over the keyboard, and the field over the toolbar', async ({
    page,
  }) => {
    const field = page.getByRole('textbox', { name: 'Field 9', exact: true });
    const toolbar = page.getByRole('button', { name: 'Chat' }).locator('..');
    const bar = page.locator('header').first();

    // The keyboard comes over the field.
    await field.focus();

    expect((await rectOf(field)).bottom).toBeGreaterThan(508);

    await openKeyboard(page, 336);
    await waitForFrames(page);

    expect((await rectOf(toolbar)).bottom).toBeCloseTo(508, 0);
    expect((await rectOf(field)).bottom).toBeLessThanOrEqual(
      (await rectOf(toolbar)).top,
    );
    expect((await rectOf(field)).top).toBeGreaterThanOrEqual(
      (await rectOf(bar)).bottom,
    );

    await openKeyboard(page, 0);
    await waitForFrames(page);

    expect((await rectOf(toolbar)).bottom).toBeCloseTo(844, 0);
  });

  for (const name of ['the form', 'the chat', 'turned on later']) {
    test(`the toolbar follows when iOS moves the page and back: ${name}`, async ({
      page,
    }) => {
      if (name === 'the chat') {
        await page.getByRole('button', { name: 'Chat' }).tap();
        const log = page.getByRole('log');

        await expect.poll(async () => (await rectOf(log)).left).toBe(0);
      }
      if (name === 'turned on later') {
        await page.getByRole('button', { name: 'Turn off' }).tap();
        await page.getByRole('button', { name: 'Turn on' }).tap();

        await expect(
          page.getByRole('button', { name: 'Turn off' }),
        ).toBeVisible();
      }
      const toolbar =
        name === 'the chat'
          ? page.getByRole('textbox', { name: 'Message' })
          : page.getByRole('button', { name: 'Chat' });
      const bottomOfToolbar = async () =>
        Math.round(
          await toolbar.evaluate(
            (el) =>
              el
                .closest('section')!
                .querySelector(':scope > div:last-of-type')!
                .getBoundingClientRect().bottom,
          ),
        );

      await openKeyboard(page, 336);
      await waitForFrames(page);

      expect(await bottomOfToolbar()).toBe(508);

      await openKeyboard(page, 336, 1, 100);
      await waitForFrames(page);

      expect(await bottomOfToolbar()).toBe(608);

      await openKeyboard(page, 336);
      await waitForFrames(page);

      expect(await bottomOfToolbar()).toBe(508);
    });
  }

  // What WebKit says in a web view that fills the screen. `innerHeight` ends
  // where the document ends, and the page can be moved by all of the keyboard.
  test('the bar and the toolbar show when iOS has moved the page to its end', async ({
    page,
  }) => {
    await page.addStyleTag({
      content: ':root { --safe-area-bottom: 34px; }',
    });
    await page.getByRole('button', { name: 'Chat' }).tap();
    const log = page.getByRole('log');
    const field = page.getByRole('textbox', { name: 'Message' });

    await expect.poll(async () => (await rectOf(log)).left).toBe(0);

    const bar = page.locator('header').last();
    const layout = async () => ({
      bar: Math.round((await rectOf(bar)).top),
      gap: Math.round(844 - (await rectOf(field)).bottom),
    });
    const closed = await layout();

    await field.focus();
    await openKeyboard(page, 336);
    await page.evaluate(() => {
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: 844 - 336,
      });
    });
    await openKeyboard(page, 336, 1, 336);

    await expect.poll(layout).toEqual({ bar: 336, gap: closed.gap - 34 });
  });

  test('content that scrolls itself ends at the toolbar over the keyboard', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Chat' }).tap();
    const log = page.getByRole('log');
    const field = page.getByRole('textbox', { name: 'Message' });

    await expect.poll(async () => (await rectOf(log)).left).toBe(0);

    const before = await rectOf(log);

    await field.focus();
    await openKeyboard(page, 336);
    await waitForFrames(page);

    const after = await rectOf(log);

    expect(after.top).toBeCloseTo(before.top, 0);
    expect(before.bottom - after.bottom).toBeCloseTo(336, 0);
    expect((await rectOf(field)).bottom).toBeLessThanOrEqual(508);
  });

  test('a swipe back can start on the content of the page', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch through Chrome');

    await page.getByRole('button', { name: 'Chat' }).tap();
    const log = page.getByRole('log');

    await expect.poll(async () => (await rectOf(log)).left).toBe(0);

    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: 400, id: 1 }],
      });
    await touch('touchStart', 80);
    for (let x = 90; x <= 350; x += 20) {
      await touch('touchMove', x);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');

    await expect(log).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Chat' })).toBeVisible();
  });
});

test.describe('with a FloatingBar and a FloatingButton', () => {
  const bar = (page: Page) => page.getByTestId('bar');
  const button = (page: Page) => page.getByRole('button', { name: 'New note' });

  // Polls, as the page can scroll smoothly, with the bar in place all the way.
  const expectOverBar = (page: Page) =>
    expect
      .poll(async () => {
        const last = await rectOf(page.getByRole('link', { name: 'Note 40' }));
        return (await rectOf(bar(page))).top - last.bottom;
      })
      .toBeGreaterThan(0);

  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/mobile-page/floating');
  });

  test('they stay in the same place, and leave the end of the page free', async ({
    page,
  }) => {
    const last = page.getByRole('link', { name: 'Note 40' });
    const expectInPlace = async () => {
      // 5px into the room of the home indicator.
      await expect
        .poll(async () => Math.round((await rectOf(bar(page))).bottom))
        .toBe(844 - 29);

      const { bottom, right } = await rectOf(button(page));

      expect(Math.round(bottom)).toBe(844 - 29);
      expect(Math.round(right)).toBe(390 - 16);
      expect(Math.round((await rectOf(bar(page))).left)).toBe(16);
    };

    await expectInPlace();
    await page.evaluate(() => window.scrollTo(0, 300));
    await expectInPlace();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expectInPlace();
    await expectOverBar(page);

    await page.getByRole('button', { name: 'Shorter' }).tap();

    await expect(last).toHaveCount(0);

    await expectInPlace();

    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844);
  });

  test('they are right over a toolbar, at any place on the page', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Toolbar' }).tap();
    const toolbar = page
      .getByRole('button', { name: 'Send all' })
      .locator('..');
    const last = page.getByRole('link', { name: 'Note 40' });
    // The bar is 16px over it. Its height is a rounded number.
    const expectInPlace = async () => {
      for (const part of [bar(page), button(page)]) {
        await expect
          .poll(async () =>
            Math.abs(
              (await rectOf(toolbar)).top - (await rectOf(part)).bottom - 16,
            ),
          )
          .toBeLessThanOrEqual(1);
      }
    };

    await expectInPlace();
    await page.evaluate(() => window.scrollTo(0, 300));
    await expectInPlace();
    // Throws when the toolbar is over it.
    await button(page).tap({ trial: true });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expectInPlace();
    await expectOverBar(page);

    await page.getByRole('button', { name: 'Shorter' }).tap();

    await expect(last).toHaveCount(0);

    await expectInPlace();

    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844);
  });

  for (const hasToolbar of [false, true]) {
    test(`a link that gets focus is not behind them${hasToolbar ? ', with a toolbar' : ''}`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Safari does not Tab to links');

      if (hasToolbar) {
        await page.getByRole('button', { name: 'Toolbar' }).tap();

        await expect(
          page.getByRole('button', { name: 'Send all' }),
        ).toBeVisible();
      }
      await expectFocusAboveBar(page);
    });
  }

  async function expectFocusAboveBar(page: Page) {
    const focused = page.locator('a:focus');
    await page.getByRole('link', { name: 'Note 1', exact: true }).focus();

    for (let i = 0; i < 32; i++) {
      await page.keyboard.press('Tab');
      const { top } = await rectOf(bar(page));

      await expect
        .poll(async () => (await rectOf(focused)).bottom)
        .toBeLessThanOrEqual(top);
    }
  }
});

test('a FloatingBar in a list over the toolbar is at the bottom of the list', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/floating-list');
  const list = page.getByTestId('list');

  for (const top of [0, 300, 10_000]) {
    await list.evaluate(
      (el, y) => el.scrollTo({ top: y, behavior: 'instant' }),
      top,
    );

    await expect
      .poll(
        async () =>
          (await rectOf(list)).bottom -
          (await rectOf(page.getByTestId('bar'))).bottom,
      )
      .toBeCloseTo(16, 0);
  }

  // At the end, where the last row is clear of it.
  const last = page.getByRole('button', { name: 'Older notes' });

  expect((await rectOf(last)).bottom).toBeLessThan(
    (await rectOf(page.getByTestId('bar'))).top,
  );

  // What gets focus from the keyboard keeps clear of the bar, and not of the
  // toolbar too.
  await page.keyboard.press('Tab');
  await last.focus();

  await expect(last).toHaveCSS('scroll-margin-bottom', '104px');
});

test('a component in start that renders nothing leaves no gap', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/thread');

  // The padding of the bar.
  expect((await rectOf(page.getByRole('heading', { level: 1 }))).left).toBe(16);
});

test('the Latest button shows when the user has scrolled up, and goes to the end', async ({
  page,
}) => {
  await expectCleanHydration(page, '/mobile-page/thread');
  const log = page.getByRole('log');
  const latest = page.getByRole('button', { name: 'Latest' });
  const fromEnd = () =>
    log.evaluate((el) =>
      Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
    );

  await expect.poll(fromEnd).toBe(0);
  await expect(latest).toBeHidden();

  await log.evaluate((el) => el.scrollTo({ top: 200, behavior: 'instant' }));

  await expect(latest).toBeVisible();

  // Over the messages, and right over the field.
  const button = await rectOf(latest);
  const field = await rectOf(page.getByRole('textbox', { name: 'Message' }));

  expect(button.bottom).toBeLessThan(field.top);
  expect(field.top - button.bottom).toBeLessThan(40);

  // A new message does not move a user who reads.
  await page.getByRole('button', { name: 'Get one' }).tap();

  await expect(page.getByText('Message 61')).toBeAttached();
  expect(await log.evaluate((el) => el.scrollTop)).toBe(200);
  await expect(latest).toBeVisible();

  await latest.tap();

  await expect.poll(fromEnd).toBe(0);
  await expect(latest).toBeHidden();

  // At the end again, so it follows.
  await page.getByRole('button', { name: 'Get one' }).tap();

  await expect(page.getByText('Message 62')).toBeInViewport();
  await expect.poll(fromEnd).toBe(0);
});
