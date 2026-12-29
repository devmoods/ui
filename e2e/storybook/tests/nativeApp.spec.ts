import { AxeBuilder } from '@axe-core/playwright';
import {
  type CDPSession,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';

import { expectReadableUnderMouse } from './intentCountContrasts';

const row = (page: Page, name: string) =>
  page.locator('[data-dmk-navigation-view]').last().getByText(name).first();

async function middle(page: Page, name: string) {
  const box = (await row(page, name).boundingBox())!;
  return box.y + box.height / 2;
}

const pageLeft = (page: Page) =>
  page
    .locator('[data-dmk-navigation-view]')
    .last()
    .evaluate((el) => el.getBoundingClientRect().left);

/**
 * Drags a finger, and holds it still before it lifts. Gives how far the page
 * has moved to the side with the finger.
 */
async function swipe(
  page: Page,
  { x, y, by, up = 0 }: { x: number; y: number; by: number; up?: number },
) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove', part: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: x + by * part, y: y - up * part, id: 1 }],
    });
  const before = await pageLeft(page);
  await touch('touchStart', 0);
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', step / 10);
  }
  await page.waitForTimeout(150);
  const moved = (await pageLeft(page)) - before;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });

  return moved;
}

/**
 * Opens the app as from the home screen of an iPhone, where it has the swipe
 * back. In a new window, as nothing can be before it in the history.
 */
async function openFromHomeScreen(page: Page, url: string) {
  await page.goto('/favicon.svg');
  await page.context().addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });

  const opened = page.waitForEvent('popup');
  await page.evaluate((to) => void window.open(to), url);
  const app = await opened;
  await app.waitForLoadState();

  return app;
}

/** Taps the first job, and then its messages. */
async function openChat(app: Page) {
  await app
    .getByRole('button', { name: 'Tap drips in the kitchen', exact: true })
    .tap();
  await app.getByRole('button', { name: 'Messages' }).last().tap();

  await expect(app.getByRole('log')).toBeVisible();
  // A page takes no swipe while it slides in.
  await expect(app.locator('[data-slide]')).toHaveCount(0);
}

/** The red, green and blue at these points of the screen. */
async function pixels(page: Page, points: { x: number; y: number }[]) {
  const screenshot = (await page.screenshot({ scale: 'css' })).toString(
    'base64',
  );
  return page.evaluate(
    async ([png, places]) => {
      const picture = new Image();
      picture.src = `data:image/png;base64,${png}`;
      await picture.decode();
      const canvas = document.createElement('canvas');
      canvas.width = picture.width;
      canvas.height = picture.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(picture, 0, 0);

      return places.map(({ x, y }) => [
        ...context.getImageData(x, y, 1, 1).data.slice(0, 3),
      ]);
    },
    [screenshot, points] as const,
  );
}

/** iOS keeps this much of the screen over the app for the clock. */
async function setStatusBar(opener: Page, statusBar: number) {
  await opener.context().addInitScript((height) => {
    // A new window can have the screen of the computer, and gets its size
    // after this script.
    Object.defineProperties(screen, {
      width: { get: () => innerWidth },
      height: { get: () => innerHeight + height },
    });
    // In iOS it is the web view, not the window of the browser.
    Object.defineProperty(window, 'outerHeight', { get: () => innerHeight });
  }, statusBar);
}

/** Waits until `stopSlide` has stopped the page on top on its way. */
async function slideStopped(app: Page) {
  await expect
    .poll(() =>
      app
        .locator('[data-slide]:last-child')
        .evaluate((view) =>
          view
            .getAnimations()
            .some(
              (animation) =>
                (animation as CSSTransition).transitionProperty ===
                  'transform' && animation.playState === 'paused',
            ),
        ),
    )
    .toBe(true);
}

/** Opens the first job, and stops this and later slides on their way. */
async function stopSlide(app: Page) {
  await app.evaluate(() => {
    const stop = () => {
      for (const animation of document.getAnimations()) {
        const { transitionProperty } = animation as CSSTransition;
        if (/^(transform|opacity)$/.test(transitionProperty)) {
          animation.pause();
          animation.currentTime = 100;
        }
      }
    };
    document.addEventListener('transitionrun', stop, true);
  });

  await app
    .getByRole('button', { name: 'Tap drips in the kitchen', exact: true })
    .tap();

  await expect(app.locator('[data-slide]')).toHaveCount(1);

  await slideStopped(app);
}

/** Holds a swipe back from the first job halfway. */
async function holdSwipe(app: Page) {
  await expect(app.locator('[data-dmk-navigation-view]')).toHaveCount(2);

  const cdp = await app.context().newCDPSession(app);

  for (let x = 100; x <= 280; x += 20) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: x === 100 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x, y: 600, id: 1 }],
    });
  }

  await expect.poll(() => pageLeft(app)).toBeGreaterThan(100);
}

const hash = (page: Page) => page.evaluate(() => location.hash);

const colors = {
  light: { base: 'rgb(241, 243, 246)', surface: 'rgb(255, 255, 255)' },
  dark: { base: 'rgb(16, 18, 22)', surface: 'rgb(27, 30, 36)' },
};

const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe('on a phone', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'Needs touch');
  });

  test('a swipe back goes from page to page, from a row', async ({
    page: opener,
  }) => {
    const page = await openFromHomeScreen(
      opener,
      '/native-app#job/1/materials',
    );
    await swipe(page, {
      x: 120,
      y: await middle(page, 'Plumber tape'),
      by: 240,
    });

    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('a swipe on the chat goes back from the home screen, but not in a tab', async ({
    page: tab,
  }) => {
    // A tab has a swipe of its own, from the browser.
    await tab.goto('/native-app#job/1/chat');

    await expect(tab.getByRole('log')).toBeVisible();
    expect(await swipe(tab, { x: 120, y: 300, by: 240 })).toBe(0);
    expect(await hash(tab)).toBe('#job/1/chat');

    const app = await openFromHomeScreen(tab, '/native-app');
    await openChat(app);

    expect(await app.evaluate(() => history.length)).toBe(1);

    expect(await swipe(app, { x: 120, y: 300, by: 240 })).toBeGreaterThan(200);
    await expect.poll(() => hash(app)).toBe('#job/1');
  });

  test('a link in an iframe gives iOS its swipe, so the app has none', async ({
    page: opener,
  }) => {
    await opener.context().route('/frame.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<a href="#there">Link in the frame</a>',
      }),
    );
    const app = await openFromHomeScreen(opener, '/native-app');
    await openChat(app);
    await app.evaluate(() => {
      const frame = document.createElement('iframe');
      frame.src = '/frame.html';
      frame.style.cssText = 'position: fixed; top: 0; left: 0; z-index: 9';
      document.body.append(frame);
    });

    await app
      .frameLocator('iframe')
      .getByRole('link', { name: 'Link in the frame' })
      .tap();

    await expect.poll(() => app.evaluate(() => history.length)).toBe(2);

    // Nothing has told the app to render since then.
    expect(await swipe(app, { x: 120, y: 300, by: 240 })).toBe(0);
    expect(await hash(app)).toBe('#job/1/chat');
  });

  test('a swipe on an open row closes it, and one from the edge goes back', async ({
    page: opener,
  }) => {
    const page = await openFromHomeScreen(
      opener,
      '/native-app#job/1/materials',
    );
    const y = await middle(page, 'Plumber tape');
    const open = page.locator('[data-swipe-row="open"]');
    await swipe(page, { x: 300, y, by: -160 });

    await expect(open).toHaveCount(1);

    await swipe(page, { x: 120, y, by: 240 });

    await expect(open).toHaveCount(0);
    expect(await hash(page)).toBe('#job/1/materials');

    await swipe(page, { x: 300, y, by: -160 });

    await expect(open).toHaveCount(1);

    await swipe(page, { x: 8, y, by: 240 });

    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('a filter that scrolls keeps its drags, but not from the edge', async ({
    page: opener,
  }) => {
    const page = await openFromHomeScreen(
      opener,
      '/native-app#job/1/materials',
    );
    const y = await middle(page, 'Still to buy');
    const scrolled = () =>
      page
        .getByRole('radiogroup', { name: 'Filter' })
        .last()
        .evaluate((el) => el.parentElement!.scrollLeft);

    await swipe(page, { x: 300, y, by: -200 });

    await expect.poll(scrolled).toBeGreaterThan(10);
    expect(await hash(page)).toBe('#job/1/materials');

    // It can scroll back, but not from the edge.
    await swipe(page, { x: 8, y, by: 240 });

    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('a scroll that starts on the filter at the edge scrolls the page', async ({
    page: opener,
  }) => {
    const page = await openFromHomeScreen(
      opener,
      '/native-app#job/1/materials',
    );
    // Low, so there is something to scroll.
    await page.setViewportSize({ width: 390, height: 560 });
    const y = await middle(page, 'Still to buy');
    await swipe(page, { x: 8, y: y + 20, by: 12, up: 100 });

    await expect.poll(() => middle(page, 'Still to buy')).toBeLessThan(y - 40);
    expect(await hash(page)).toBe('#job/1/materials');
  });

  for (const [move, url, start] of [
    ['slide', '/native-app', stopSlide],
    // From a link, so no slide has been there before it.
    ['swipe back', '/native-app#job/1', holdSwipe],
  ] as const) {
    for (const { name, statusBar, safeTop, fades } of [
      { name: 'under the status bar', statusBar: 59, safeTop: 0, fades: true },
      { name: 'on the whole screen', statusBar: 0, safeTop: 0, fades: false },
      // The window can be too small there.
      {
        name: 'that goes under the status bar',
        statusBar: 59,
        safeTop: 59,
        fades: false,
      },
    ]) {
      test(`the dim and the shadow of a ${move} ${fades ? 'fade in from' : 'start at'} the top in an app ${name}`, async ({
        page: opener,
      }) => {
        await setStatusBar(opener, statusBar);
        const app = await openFromHomeScreen(opener, url);
        const cdp = await app.context().newCDPSession(app);
        await cdp.send('Emulation.setSafeAreaInsetsOverride', {
          insets: { top: safeTop },
        });

        await start(app);

        const edge = Math.floor(await pageLeft(app));
        // Where iOS picks its color, halfway in the fade, and at its end.
        const rows = [4, 32, 56];
        const colorsAt = async (x: number) =>
          pixels(
            app,
            rows.map((y) => ({ x, y })),
          );
        const dim = await colorsAt(2);
        const dimAndShadow = await colorsAt(edge - 1);
        const pageColor = colors.light.base.match(/\d+/g)!.map(Number);
        const dims = dim.map(([red]) => pageColor[0] - red);
        const shadows = dimAndShadow.map(([red], i) => dim[i][0] - red);

        for (const [atTop, halfway, atEnd] of [dims, shadows]) {
          expect(atEnd).toBeGreaterThan(5);

          if (fades) {
            expect(halfway).toBeGreaterThan(atEnd * 0.25);
            expect(halfway).toBeLessThan(atEnd * 0.75);
          } else {
            expect(atTop).toBeGreaterThan(5);
          }
        }

        if (fades) {
          expect(dim[0]).toEqual(pageColor);
          expect(dimAndShadow[0]).toEqual(pageColor);
        } else {
          expect(new Set(dims).size).toBe(1);
        }
      });
    }
  }

  test('a page that opens during a slide has no edge at the top when the app has removed its header', async ({
    page: opener,
  }) => {
    await setStatusBar(opener, 59);
    const app = await openFromHomeScreen(opener, '/native-app');
    await app.getByRole('main').evaluate((main) => {
      const header = document.createElement('header');
      header.id = 'app-header';
      header.style.height = '60px';
      main.before(header);
    });

    await stopSlide(app);

    await expect(app.locator('[data-fade-top]')).toHaveCount(0);

    await app.evaluate(() => document.getElementById('app-header')!.remove());
    // The page is not in its place yet, so a tap can miss the button.
    await app
      .getByRole('button', { name: 'Messages' })
      .last()
      .evaluate((button: HTMLElement) => button.click());

    await expect(app.locator('[data-dmk-navigation-view]')).toHaveCount(3);

    await slideStopped(app);

    const edge = Math.floor(await pageLeft(app));
    const [under, over] = await pixels(app, [
      { x: edge - 2, y: 4 },
      { x: edge + 4, y: 4 },
    ]);

    expect(edge).toBeGreaterThan(20);
    expect(edge).toBeLessThan(300);
    expect(under).toEqual(over);
  });

  test('a tap at the edge does not put an inset shadow of the theme over the page', async ({
    page: opener,
  }) => {
    await setStatusBar(opener, 59);
    const app = await openFromHomeScreen(opener, '/native-app#job/1');
    // Like the bevel of retro-os.
    await app.addStyleTag({
      content:
        '* { --shadows-elevation2: inset 2px 0 #f00, inset -2px 0 #00f !important }',
    });

    await expect(app.locator('[data-dmk-navigation-view]')).toHaveCount(2);

    const sides = [
      { x: 0, y: 480 },
      { x: 389, y: 480 },
    ];
    const before = await pixels(app, sides);

    const cdp = await app.context().newCDPSession(app);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 2, y: 600, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });

    await expect(app.locator('[data-fade-top]')).toHaveCount(2);
    expect(await pixels(app, sides)).toEqual(before);
  });

  test('the page under a sheet does not move until the sheet is closed', async ({
    page: opener,
  }) => {
    const page = await openFromHomeScreen(opener, '/native-app#job/1');
    await page.getByRole('button', { name: 'More' }).last().tap();
    const sheet = page.getByRole('dialog', {
      name: 'Tap drips in the kitchen',
    });

    await expect(sheet).toHaveAttribute('data-enter');

    await swipe(page, { x: 120, y: 250, by: 240 });
    await page.waitForTimeout(700);

    expect(await hash(page)).toBe('#job/1');

    await page.keyboard.press('Escape');

    await expect(sheet).toBeHidden();

    await swipe(page, { x: 120, y: 500, by: 240 });

    await expect.poll(() => hash(page)).toBe('');
  });

  test('a checkbox in a row that can be tapped leaves no mark beside its box', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1/materials');

    await expect(page.getByRole('checkbox').first()).toHaveCSS(
      'position',
      'absolute',
    );
  });
});

/** Saving waits until the test calls the function this gives. */
async function holdSaving(page: Page) {
  await page.addInitScript(() => {
    const { setTimeout } = window;
    const held: (() => void)[] = [];
    // The app takes 900ms to save.
    const holding = (run: () => void, ms?: number, ...rest: unknown[]) =>
      ms === 900 ? held.push(run) : setTimeout(run, ms, ...rest);
    Object.assign(window, {
      setTimeout: holding,
      finishSaving: () => held.splice(0).forEach((run) => run()),
    });
  });

  return () =>
    page.evaluate(() =>
      (window as unknown as { finishSaving: () => void }).finishSaving(),
    );
}

test('a new job needs a name, and is saved once with what the form shows', async ({
  page,
}) => {
  const finishSaving = await holdSaving(page);
  await page.goto('/native-app');
  await page.getByRole('button', { name: 'New job' }).click();
  const sheet = page.getByRole('dialog', { name: 'New job' });
  const title = sheet.getByLabel('What is wrong?');
  const add = sheet.getByRole('button', { name: 'Add job' });

  await title.fill('   ');
  await add.click();

  expect(
    await title.evaluate((el: HTMLInputElement) => el.validity.valid),
  ).toBe(false);

  await title.fill(' The gate is stuck ');
  await sheet.getByText('Urgent').click();
  await add.click();

  // It can not be changed on the way.
  await expect(title).toBeDisabled();
  await expect(sheet.getByLabel('Building')).toBeDisabled();
  await expect(sheet.getByLabel('More about it')).toBeDisabled();
  await expect(sheet.getByLabel('Urgent')).toBeDisabled();

  await finishSaving();

  await expect(sheet).toBeHidden();

  const added = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: 'The gate is stuck' }) });

  await expect(added).toHaveCount(1);
  await expect(added.getByText('Urgent')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'The gate is stuck', exact: true }),
  ).toBeVisible();
});

test('the new job form is not empty while it closes, but the next time', async ({
  page,
}) => {
  const finishSaving = await holdSaving(page);
  await page.goto('/native-app');
  await page.getByRole('button', { name: 'New job' }).click();
  const sheet = page.getByRole('dialog', { name: 'New job' });
  const title = sheet.getByLabel('What is wrong?');

  // A draft is kept.
  await title.fill('The gate is stuck');
  await sheet.getByRole('button', { name: 'Close' }).click();

  await expect(sheet).toBeHidden();

  await page.getByRole('button', { name: 'New job, you have a draft' }).click();

  await expect(title).toHaveValue('The gate is stuck');

  // What the field shows when the closing animation starts.
  await sheet.evaluate((dialog) => {
    const field = dialog.querySelector('input')!;
    new MutationObserver(() => {
      if (!dialog.hasAttribute('data-enter')) {
        document.body.dataset.shownWhileClosing ??= field.value;
      }
    }).observe(dialog, { attributeFilter: ['data-enter'] });
  });
  await sheet.getByRole('button', { name: 'Add job' }).click();

  await expect(title).toBeDisabled();

  await finishSaving();

  await expect(sheet).toBeHidden();

  await expect(page.locator('body')).toHaveAttribute(
    'data-shown-while-closing',
    'The gate is stuck',
  );

  await page.getByRole('button', { name: 'New job', exact: true }).click();

  await expect(title).toHaveValue('');
  await expect(title).toBeEnabled();
});

test('a job keeps its name when the new one is only spaces', async ({
  page,
}) => {
  await page.goto('/native-app#job/1');
  await page.getByRole('button', { name: 'More', exact: true }).last().click();
  await page.getByRole('button', { name: 'Rename' }).click();
  const prompt = page.getByRole('dialog', { name: 'Name of the job' });
  const name = prompt.getByRole('textbox');

  await name.fill('  ');
  await prompt.getByRole('button', { name: 'Rename' }).click();

  expect(await name.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(
    false,
  );
  await expect(prompt).toBeVisible();

  await name.fill(' The gate is open ');
  await prompt.getByRole('button', { name: 'Rename' }).click();

  await expect(
    page
      .getByRole('heading', { name: 'The gate is open', exact: true })
      .first(),
  ).toBeVisible();
});

test('a field that gets focus in a low window is not behind the footer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/native-app');
  await page.getByRole('button', { name: 'New job' }).click();
  const sheet = page.getByRole('dialog', { name: 'New job' });
  const field = sheet.getByLabel('More about it');
  await sheet.getByLabel('Building').focus();

  await page.keyboard.press('Tab');

  await expect(field).toBeFocused();

  // The room around it, with 3px for the focus ring.
  const room = () =>
    sheet.evaluate((dialog) => {
      const rect = dialog.querySelector('textarea')!.getBoundingClientRect();
      const footer = dialog
        .querySelector('button[type="submit"]')!
        .parentElement!.getBoundingClientRect();
      const header = dialog.querySelector('header')!.getBoundingClientRect();
      return Math.min(rect.top - header.bottom, footer.top - rect.bottom) - 3;
    });

  await expect.poll(room).toBeGreaterThanOrEqual(0);
});

test('the page is dark while the app loads', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/NativeApp-[^/]*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  const themeColor = () =>
    page.locator('meta[name="theme-color"]').first().getAttribute('content');

  await page.goto('/native-app', { waitUntil: 'commit' });

  await expect(page.getByRole('progressbar')).toBeVisible();
  expect(await background(page, 'html')).toBe(colors.dark.base);

  const loadingColor = await themeColor();

  expect(loadingColor).not.toBe('#ffffff');

  release();

  await expect(
    page.getByRole('heading', { name: 'Jobs' }).first(),
  ).toBeVisible();

  await expect.poll(() => background(page, 'html')).toBe(colors.dark.base);
  expect(await themeColor()).toBe(loadingColor);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a count that needs you is readable under a mouse, ${colorScheme}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'A phone has no hover.');

    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/native-app');

    await expect
      .poll(() => background(page, 'html'))
      .toBe(colors[colorScheme].base);

    await expectReadableUnderMouse(
      page,
      page.getByRole('radiogroup', { name: 'Filter' }).first(),
      1,
    );
  });
}

test('the note to the shop stays with its job', async ({ page }) => {
  await page.goto('/native-app#job/1/materials');
  const note = page.getByLabel('Note to the shop');
  const pickedUpBy = page.getByLabel('Who picks it up?');
  await note.fill('Ask for Kari');
  await pickedUpBy.fill('Ola');

  await page.goto('/native-app#job/2/materials');

  await expect(note).toHaveValue('');
  await expect(pickedUpBy).toHaveValue('');

  await page.goto('/native-app#job/1/materials');

  await expect(note).toHaveValue('Ask for Kari');
  await expect(pickedUpBy).toHaveValue('Ola');
});

test('no text in the app has too little contrast', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });

    for (const path of ['', '#job/1', '#job/1/materials', '#job/1/chat']) {
      // A new page each time, as only the hash changes.
      await page.goto('about:blank');
      await page.goto(`/native-app${path}`);

      await expect(page.locator('main h1').last()).toBeVisible();
      // The theme is in place.
      await expect
        .poll(() => background(page, 'html'))
        .toBe(colors[colorScheme].base);

      if (path === '') {
        await page.getByRole('searchbox').fill('nothing has this name');

        await expect(page.getByText('No jobs here')).toBeVisible();
      }
      const { violations } = await new AxeBuilder({ page })
        .withRules(['color-contrast'])
        .analyze();

      expect(
        violations.flatMap(({ nodes }) => nodes.map(({ html }) => html)),
        `${colorScheme} ${path}`,
      ).toEqual([]);
    }
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the page and the sheets have the colors of the look, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/native-app');

    await expect(page.getByRole('button', { name: 'New job' })).toBeVisible();

    const { base, surface } = colors[colorScheme];

    // Safari shows the color of <html> behind the notch.
    await expect.poll(() => background(page, 'html')).toBe(base);
    expect(await background(page, 'ul')).toBe(surface);

    await page.getByRole('button', { name: 'New job' }).click();
    const sheet = page.getByRole('dialog', { name: 'New job' });

    await expect(sheet).toHaveCSS('background-color', surface);
    // At the bottom on a phone, and in the middle of a larger screen.
    await expect(sheet).toHaveCSS('border-top-left-radius', '28px');
  });
}

const styleOf = (element: Locator) =>
  element.evaluate((el) => {
    const { borderRadius, fontSize, boxShadow } = getComputedStyle(el);
    return { borderRadius, fontSize, boxShadow };
  });

/** The background of a row in the list while it is pressed. */
const pressedColor = (list: Locator) =>
  list.evaluate((el) => {
    const probe = document.createElement('div');
    probe.style.background = 'var(--list-group-pressed)';
    el.append(probe);
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  });

/** The contrast of the first color in `a` with the one in `b`. */
const contrast = (page: Page, a: string, b: string) =>
  page.evaluate(
    (values) => {
      const context = document.createElement('canvas').getContext('2d')!;
      const [dark, light] = values
        .map((value) => {
          context.fillStyle = /(?:rgb|color)\([^)]*\)/.exec(value)![0];
          context.fillRect(0, 0, 1, 1);
          const [red, green, blue] = [
            ...context.getImageData(0, 0, 1, 1).data,
          ].map((channel) => {
            const part = channel / 255;
            return part <= 0.04045
              ? part / 12.92
              : ((part + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        })
        .sort((x, y) => x - y);
      return (light + 0.05) / (dark + 0.05);
    },
    [a, b],
  );

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the menu of a row looks like the list it is over, ${colorScheme}`, async ({
    page,
    isMobile,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/native-app');

    await expect
      .poll(() => background(page, 'html'))
      .toBe(colors[colorScheme].base);

    const list = page.getByRole('list').first();
    const name = page.getByRole('button', {
      name: 'Tap drips in the kitchen',
      exact: true,
    });
    const menu = page.getByRole('menu');
    const remove = menu.getByRole('menuitem', { name: 'Delete' });
    const done = menu.getByRole('menuitem', { name: 'Done' });

    await name.click({ button: 'right' });

    await expect(remove).toBeVisible();

    expect((await styleOf(list)).borderRadius).toBe('20px');
    expect((await styleOf(menu)).borderRadius).toBe('20px');
    expect((await styleOf(remove)).fontSize).toBe(
      (await styleOf(name)).fontSize,
    );

    if (isMobile) {
      expect((await remove.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    // The keys move the gray of a pressed row, and a ring that can be seen.
    const gray = await pressedColor(list);

    for (const [key, focused, other] of [
      ['ArrowDown', remove, done],
      ['ArrowDown', done, remove],
      ['ArrowUp', remove, done],
    ] as const) {
      await page.keyboard.press(key);

      await expect(focused).toBeFocused();

      // They fade in and out.
      await expect(focused).toHaveCSS('background-color', gray);
      await expect(focused).toHaveCSS('font-weight', '400');
      await expect(other).toHaveCSS('box-shadow', 'none');

      for (const behind of [gray, colors[colorScheme].surface]) {
        await expect
          .poll(async () =>
            contrast(page, (await styleOf(focused)).boxShadow, behind),
          )
          .toBeGreaterThanOrEqual(3);
      }
    }

    const { violations } = await new AxeBuilder({ page })
      .include('[role="menu"]')
      .withRules(['color-contrast'])
      .analyze();

    expect(violations).toEqual([]);
  });
}
