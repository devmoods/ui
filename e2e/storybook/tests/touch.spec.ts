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
  guidePages,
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

async function fingers(page: Page, safeAreaBottom = 0) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  if (safeAreaBottom) {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { bottom: safeAreaBottom },
    });
  }
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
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
    startSwipe: async ({ x, y }: Point) => {
      await touch('touchStart', [{ x, y }]);
      await touch('touchMove', [{ x: x + 20, y }]);
      await touch('touchMove', [{ x: x + 110, y }]);
    },
    cancelSwipe: () => touch('touchCancel', []),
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

// A phone can pan the visual viewport independently of resizing it.
// Keep the layout viewport (and dvh) unchanged, as a WebView can do.
async function setVisualViewport(
  page: Page,
  height: number,
  offsetTop = 0,
  scale = 1,
  event = 'resize',
) {
  await page.evaluate(
    ({ dimensions, type }) => {
      const viewport = window.visualViewport!;

      for (const [key, value] of Object.entries(dimensions)) {
        Object.defineProperty(viewport, key, { configurable: true, value });
      }
      Object.defineProperty(viewport, 'pageTop', {
        configurable: true,
        get: () => window.scrollY + viewport.offsetTop,
      });
      viewport.dispatchEvent(new Event(type));
    },
    { dimensions: { height, offsetTop, scale }, type: event },
  );
}

// Read all the edges together. During rotation, the viewport, the form
// layout and the scroll position can change in separate updates.
async function checkSheet(
  sheet: Locator,
  top: number,
  bottom: number,
  safeArea = 0,
) {
  await expect
    .poll(() =>
      sheet.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const field = el.querySelector('textarea')!.getBoundingClientRect();
        const header = el.querySelector('header')!.getBoundingClientRect();
        const footer = el.querySelector('footer')!.getBoundingClientRect();
        return {
          top: rect.top,
          bottom: rect.bottom,
          footerBottom: Math.round(footer.bottom),
          fieldVisible: field.top >= header.bottom && field.bottom < footer.top,
        };
      }),
    )
    .toEqual({
      top,
      bottom,
      footerBottom: bottom - safeArea,
      fieldVisible: true,
    });
  await expect(sheet.getByRole('textbox', { name: 'Notes' })).toBeFocused();
}

// Dismiss the keyboard halfway through the slide. Seek the transition
// in the page so we can measure its end before Ariakit hides the panel.
async function checkKeyboardExit(
  sheet: Locator,
  close: () => Promise<unknown>,
) {
  const layout = await sheet.evaluateHandle((el) => {
    function read() {
      const { bottom, paddingBottom } = getComputedStyle(el);
      return {
        bottom,
        paddingBottom,
        height: el.clientHeight,
        header: el.querySelector('header')?.clientHeight,
      };
    }
    const sample = { layouts: [read()], endTop: -1 };
    const observer = new MutationObserver(() => {
      observer.disconnect();
      sample.layouts.push(read());
      const slide = el
        .getAnimations()
        .find(
          (a) =>
            a instanceof CSSTransition && a.transitionProperty === 'transform',
        )!;
      slide.currentTime = Number(slide.effect!.getComputedTiming().endTime) / 2;
      const viewport = window.visualViewport!;

      for (const key of ['height', 'offsetTop', 'scale']) {
        Reflect.deleteProperty(viewport, key);
      }
      viewport.dispatchEvent(new Event('resize'));
      slide.finish();
      sample.endTop = el.getBoundingClientRect().top;
    });
    observer.observe(el, { attributeFilter: ['data-enter'] });
    return sample;
  });
  await close();

  await expect(sheet).toBeHidden();

  const {
    layouts: [open, closing],
    endTop,
  } = await layout.jsonValue();

  expect(closing).toEqual(open);
  expect(endTop).toBeGreaterThanOrEqual(844);
}

async function openModalSheet(page: Page, name: string) {
  const finger = await fingers(page, 34);
  await page.goto('/components/Modal');
  const trigger = page.getByRole('button', { name, exact: true });
  // Text above the story can move the button as its font loads.
  await trigger.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await finger.tap(await centerOf(trigger));
  const sheet = page.getByRole('dialog', { name, exact: true });

  await expect(sheet).toHaveCSS('padding-bottom', '34px');

  return { finger, sheet };
}

test('a team member and the edited email stay in the sheet as it slides out', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const name = 'Ola Nordmann';
  const { finger, sheet } = await openModalSheet(page, name);
  const email = sheet.getByRole('textbox', { name: 'Email' });

  await expect(sheet).toHaveAttribute('data-enter');

  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  );
  await email.fill('new@example.com');

  // Read the sheet when it starts moving, even on a slow test runner.
  const closing = await sheet.evaluateHandle((el) => {
    const sample: { title?: string; email?: string } = {};

    function read(event: Event) {
      if (
        event.target === el &&
        event instanceof TransitionEvent &&
        event.propertyName === 'transform'
      ) {
        el.removeEventListener('transitionstart', read);
        sample.title = el.querySelector('header')?.innerText.trim();
        sample.email = el.querySelector('input')?.value;
      }
    }

    el.addEventListener('transitionstart', read);
    return sample;
  });

  await finger.tap(await centerOf(sheet.getByRole('button', { name: 'Save' })));

  await expect(page.locator('[data-dmk-modal]:visible')).toHaveCount(0);
  expect(await closing.jsonValue()).toEqual({
    title: name,
    email: 'new@example.com',
  });

  await finger.tap(
    await centerOf(page.getByRole('button', { name, exact: true })),
  );

  await expect(email).toHaveValue('new@example.com');
});

async function focusNotes(page: Page) {
  const { finger, sheet } = await openModalSheet(page, 'Edit event');
  const body = sheet.locator('section').first();
  const notes = sheet.getByRole('textbox', { name: 'Notes' });
  await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await finger.tap(await centerOf(notes));

  await expect(notes).toBeFocused();

  return { finger, sheet, notes };
}

test('the keyboard leaves the last field and sticky footer in view as the sheet moves', async ({
  page,
}) => {
  const { finger, sheet, notes } = await focusNotes(page);
  const save = sheet.getByRole('button', { name: 'Save', exact: true });
  await setVisualViewport(page, 500);
  await checkSheet(sheet, 32, 500);
  await setVisualViewport(page, 500, 90, 1, 'scroll');
  await checkSheet(sheet, 122, 590);
  await setVisualViewport(page, 400, 90);
  await checkSheet(sheet, 122, 490);

  await page.setViewportSize({ width: 844, height: 390 });
  await setVisualViewport(page, 240, 60);
  await checkSheet(sheet, 68, 300);
  await page.setViewportSize({ width: 390, height: 844 });
  await setVisualViewport(page, 400, 90);
  await checkSheet(sheet, 122, 490);

  // The user can still scroll away from the field to read the rest.
  const title = sheet.getByRole('textbox', { name: 'Title' });
  await title.scrollIntoViewIfNeeded();

  await expect(title).toBeInViewport();
  await expect(notes).toBeFocused();
  expect((await save.boundingBox())!.y).toBeLessThan(490);

  // Pinch zoom and keyboard dismissal both restore the original layout.
  await setVisualViewport(page, 400, 90, 2);

  await expect(sheet).toHaveCSS('padding-bottom', '34px');
  await expect(sheet).toHaveCSS('bottom', '0px');

  await setVisualViewport(page, 500);

  await expect(sheet).toHaveCSS('padding-bottom', '0px');

  await setVisualViewport(page, 844);

  await expect(sheet).toHaveCSS('padding-bottom', '34px');
  expect((await sheet.boundingBox())!.height).toBe(812);

  // On iOS, tapping Save can leave the keyboard up until the field is gone.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await setVisualViewport(page, 240, 90);
  await checkSheet(sheet, 98, 330);
  await checkKeyboardExit(sheet, async () => finger.tap(await centerOf(save)));

  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Edit event' })),
  );

  await expect(sheet).toHaveCSS('padding-bottom', '34px');
  await expect(sheet).toHaveCSS('bottom', '0px');
});

/** Waits until the sheet stands still, as a tap needs its real place. */
async function slidIn(sheet: Locator) {
  await expect(sheet).toHaveAttribute('data-enter');

  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  );
}

test('a sheet with changes springs back from a swipe and asks', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/Modal');
  const edit = page.getByRole('button', { name: 'Edit expense' });
  await edit.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await finger.tap(await centerOf(edit));
  const sheet = page.getByRole('dialog', { name: 'Expense' });
  const question = page.getByRole('dialog', { name: 'Close without saving?' });
  const text = sheet.getByRole('textbox');
  await slidIn(sheet);
  await text.fill('Taxi');
  const { x, y } = await centerOf(sheet.locator('header'));
  const top = (await sheet.boundingBox())!.y;

  await finger.drag({ x, y }, { x, y: y + 150 });

  await slidIn(question);

  await expect.poll(async () => (await sheet.boundingBox())!.y).toBe(top);

  await finger.tap(
    await centerOf(question.getByRole('button', { name: 'Keep editing' })),
  );

  await expect(question).toBeHidden();
  await expect(text).toHaveValue('Taxi');

  await finger.drag({ x, y }, { x, y: y + 150 });
  await slidIn(question);
  await finger.tap(
    await centerOf(
      question.getByRole('button', { name: 'Close without saving' }),
    ),
  );

  await expect(sheet).toBeHidden();
  await expect(question).toBeHidden();
});

test('a short sheet without a keyboard keeps its buttons above the home indicator', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 280 });
  const { finger, sheet } = await openModalSheet(page, 'Sort and filter');
  const results = sheet.getByRole('button', { name: 'Show 24 results' });

  await expect
    .poll(() =>
      results.evaluate((button) => button.getBoundingClientRect().bottom),
    )
    .toBeLessThanOrEqual(280 - 34);

  await finger.tap(await centerOf(results));

  await expect(sheet).toBeHidden();
});

// Like iOS with `interactive-widget=resizes-content`. The web view keeps its
// size, and only the page in it gets lower.
test('a sheet ends at the keyboard when that makes the page lower', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'outerHeight', { value: 844 });
  });
  const { sheet } = await focusNotes(page);
  const top = (await sheet.boundingBox())!.y;

  await page.setViewportSize({ width: 390, height: 500 });
  await checkSheet(sheet, 32, 500);

  await expect(sheet).toHaveCSS('padding-bottom', '0px');

  await page.setViewportSize({ width: 390, height: 844 });

  await expect(sheet).toHaveCSS('padding-bottom', '34px');
  await expect.poll(async () => (await sheet.boundingBox())!.y).toBe(top);
});

test('a sheet keeps the focused field clear of the footer when the window gets another size', async ({
  page,
}) => {
  const { sheet } = await focusNotes(page);
  await page.setViewportSize({ width: 844, height: 240 });
  await checkSheet(sheet, 0, 240, 34);
  await page.setViewportSize({ width: 844, height: 390 });

  await expect(sheet).toHaveCSS('padding-bottom', '34px');
});

test('swiping a Picker sheet clears the screen as the keyboard closes', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/Picker');
  await finger.tap(
    await centerOf(page.getByRole('combobox', { name: 'Fruit', exact: true })),
  );
  const sheet = page.getByRole('dialog', { name: 'Fruit', exact: true });
  await setVisualViewport(page, 420, 110);

  await expect
    .poll(() => sheet.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBe(530);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const header = await centerOf(sheet.getByText('Fruit', { exact: true }));
  await checkKeyboardExit(sheet, () =>
    finger.drag(header, { x: header.x, y: header.y + 120 }),
  );
});

for (const [component, role, name] of [
  ['Dialog', 'button', 'Rename list'],
  ['Picker', 'combobox', 'Fruit'],
] as const) {
  test(`${component} sheets fit the visible area even when the keyboard is already open`, async ({
    page,
  }) => {
    const finger = await fingers(page, 34);
    await page.goto(`/components/${component}`);
    const trigger = page.getByRole(role, { name, exact: true });
    await trigger.scrollIntoViewIfNeeded();
    await setVisualViewport(page, 420, 110);
    await finger.tap(await centerOf(trigger));
    const sheet = page.getByRole('dialog', { name, exact: true });

    await expect
      .poll(() => sheet.evaluate((el) => el.getBoundingClientRect().bottom))
      .toBe(530);
    expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(142);
    await expect(sheet).toHaveCSS('padding-bottom', '0px');

    await setVisualViewport(page, 420, 110, 2);

    await expect(sheet).toHaveCSS('padding-bottom', '34px');
    await expect
      .poll(() => sheet.evaluate((el) => el.getBoundingClientRect().bottom))
      .toBe(844);
  });
}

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

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`a sheet with sizes grows before its content scrolls, and shrinks before it closes (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    const finger = await fingers(page);
    await page.goto('/components/Modal');
    await finger.tap(
      await centerOf(page.getByRole('button', { name: 'Show stops' })),
    );
    const sheet = page.getByRole('dialog', { name: /^Line 4/ });
    const height = () => sheet.evaluate((el) => el.clientHeight);

    const scrollTop = () =>
      sheet.evaluate((el) => el.querySelector('section')!.scrollTop);

    // Set by a drag, and removed when it has settled.
    const settled = async () => {
      await expect(sheet).toHaveJSProperty('style.height', '');
      await expect(sheet).toHaveJSProperty('style.transform', '');
    };

    // Half of 844px.
    await expect.poll(height).toBeCloseTo(422, -1);
    await expect
      .poll(async () => (await sheet.boundingBox())!.y)
      .toBeCloseTo(422, -1);

    // On a row of the list, which could scroll.
    await finger.drag({ x: 200, y: 800 }, { x: 200, y: 500 });

    await expect.poll(height).toBeGreaterThan(800);

    await settled();

    expect(await scrollTop()).toBe(0);

    await finger.drag({ x: 200, y: 800 }, { x: 200, y: 600 });

    await expect.poll(scrollTop).toBeGreaterThan(50);
    expect(await height()).toBeGreaterThan(800);

    // Down scrolls back to the top first. The next drag makes it smaller.
    await finger.drag({ x: 200, y: 400 }, { x: 200, y: 800 });

    await expect.poll(scrollTop).toBe(0);
    expect(await height()).toBeGreaterThan(800);

    await finger.drag({ x: 200, y: 300 }, { x: 200, y: 600 });

    await expect.poll(height).toBeCloseTo(422, -1);

    await settled();

    await finger.drag({ x: 200, y: 450 }, { x: 200, y: 700 });

    await expect(sheet).toBeHidden();
  });
}

test('a sheet with sizes stays above the keyboard with the field in view', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/Modal');
  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Show stops' })),
  );
  const sheet = page.getByRole('dialog', { name: /^Line 4/ });
  const field = sheet.getByRole('textbox', { name: 'Find a stop' });
  await finger.tap(await centerOf(field));

  await expect(field).toBeFocused();

  // It keeps its height when there is room, and else fits.
  for (const [visible, top] of [
    [508, 86],
    [380, 12],
  ]) {
    await setVisualViewport(page, visible);

    await expect
      .poll(async () => {
        const box = (await sheet.boundingBox())!;
        return [Math.round(box.y), Math.round(box.y + box.height)];
      })
      .toEqual([top, visible]);

    const box = (await field.boundingBox())!;

    expect(box.y).toBeGreaterThan(top);
    expect(box.y + box.height).toBeLessThan(visible);
  }

  // Both sizes are equally tall now, so a drag up scrolls the list.
  const content = sheet.locator('section');
  await content.evaluate((el) =>
    el.addEventListener('scrollend', () => (el.dataset.scrolled = 'true')),
  );
  await finger.drag({ x: 200, y: 340 }, { x: 200, y: 140 });

  // A finger on a list that still moves goes on scrolling it.
  await expect(content).toHaveAttribute('data-scrolled', 'true');
  expect(await content.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);

  // Without the keyboard it has two heights again.
  await setVisualViewport(page, 844);

  await expect
    .poll(async () => (await sheet.boundingBox())!.height)
    .toBeCloseTo(422, -1);

  await finger.drag({ x: 200, y: 800 }, { x: 200, y: 500 });

  await expect
    .poll(async () => (await sheet.boundingBox())!.height)
    .toBeGreaterThan(800);
});

test('a mouse drags the handle of a sheet up and down, and a click works too', async ({
  page,
}) => {
  await page.goto('/components/Modal');
  await page.getByRole('button', { name: 'Show stops' }).click();
  const sheet = page.getByRole('dialog', { name: /^Line 4/ });
  const handle = sheet.getByRole('button', { name: 'Full height' });
  const height = async () => (await sheet.boundingBox())!.height;

  await expect
    .poll(async () => (await sheet.boundingBox())!.y)
    .toBeCloseTo(422, -1);

  const drag = async (distance: number) => {
    const bar = await centerOf(handle.locator('span'));
    await page.mouse.move(bar.x, bar.y);
    await page.mouse.down();
    await page.mouse.move(bar.x, bar.y + distance, {
      steps: Math.abs(distance) / 3,
    });
    await page.mouse.up();
  };
  // Small steps, so the mouse is outside the sheet before the drag starts.
  await drag(-300);

  await expect.poll(height).toBeGreaterThan(800);
  await expect(sheet).toHaveJSProperty('style.height', '');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');

  await handle.click();

  await expect.poll(height).toBeCloseTo(422, -1);
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
});

for (const [from, title, label, text] of [
  ['a button', 'Rename the album', 'Name', 'Summer trip'],
  ['a menu', 'Rename the board', 'Board name', 'Kitchen'],
] as const) {
  test(`a prompt from ${from} focuses its field in the same tap, with the text selected`, async ({
    page,
  }) => {
    // The page moves while the stories and the fonts load, and a tap would
    // hit something else.
    await page.goto('/components/Prompt', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const menu = page.getByRole('button', { name: 'Board', exact: true });
    if (from === 'a menu') {
      // With room for the open menu. A page that scrolls to an item moves the
      // menu, and the tap hits what is under it.
      await menu.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await menu.tap();
    }
    const trigger =
      from === 'a menu'
        ? page.getByRole('menuitem', { name: 'Rename' })
        : page.getByRole('button', { name: 'Rename album' });

    await expect(trigger).toBeVisible();

    // The last listener for the tap. iOS opens the keyboard only for a field
    // that has focus by then.
    await page.evaluate(() => {
      window.addEventListener('click', () => {
        const field = document.activeElement as HTMLInputElement;
        document.body.dataset.selected = field.value?.slice(
          field.selectionStart!,
          field.selectionEnd!,
        );
      });
    });
    await trigger.tap();

    await expect(page.locator('body')).toHaveAttribute('data-selected', text);

    const dialog = page.getByRole('dialog', { name: title });

    await expect(dialog.getByRole('textbox', { name: label })).toBeFocused();

    await page.keyboard.type('Fjelltur');
    await page.keyboard.press('Enter');

    await expect(dialog).toBeHidden();
    await expect(page.getByText('is called “Fjelltur”.')).toBeVisible();

    if (from === 'a menu') {
      await expect(menu).toBeFocused();
    }
  });
}

test('the app can set the room for the home indicator in every sheet', async ({
  page,
}) => {
  const finger = await fingers(page, 34);

  for (const [path, role, name] of [
    ['Modal', 'button', 'Show stops'],
    ['Picker', 'combobox', 'Fruit'],
  ] as const) {
    await page.goto(`/components/${path}`);
    const trigger = page.getByRole(role, { name, exact: true });
    await trigger.scrollIntoViewIfNeeded();
    await finger.tap(await centerOf(trigger));
    const sheet = page.locator('[data-dmk-modal][data-open]');

    await expect(sheet).toHaveCSS('padding-bottom', '34px');

    await page.evaluate(() =>
      document.documentElement.style.setProperty('--safe-area-bottom', '0px'),
    );

    await expect(sheet).toHaveCSS('padding-bottom', '0px');
  }
});

test('the native look of an action sheet has a close button with a big tap area', async ({
  page,
}) => {
  await storybookTheme('ios', 'light')(page);
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  await page.getByText('List', { exact: true }).first().click();
  const more = page.getByRole('button', { name: 'More', exact: true }).first();
  await finger.tap(await centerOf(more));
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });

  await expect(sheet).toHaveCSS('border-top-left-radius', '28px');
  await expect(sheet.getByRole('button', { name: 'Cancel' })).toHaveCount(0);

  const close = sheet.getByRole('button', { name: 'Close' });
  const box = (await close.boundingBox())!;

  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);

  await finger.tap(await centerOf(close));

  await expect(sheet).toBeHidden();
  await expect(more).toBeFocused();
});

test('swiping from an action cancels the sheet without choosing it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  // The first More, in the Default story. Grouped has one too.
  const more = page.getByRole('button', { name: 'More', exact: true }).first();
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

test('the grouped look floats its cards above the safe area and swipes away', async ({
  page,
}) => {
  const finger = await fingers(page, 34);
  await page.goto('/components/ActionSheet');
  const more = page.getByRole('button', { name: 'More', exact: true }).nth(1);
  await finger.tap(await centerOf(more));
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });

  await expect(sheet).toHaveAttribute('data-enter');

  await sheet.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished));
  });

  // The panel is see-through. The rows and Cancel are separate cards, with
  // a gap between them and at the sides, above the home indicator.
  expect(
    await sheet.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe('rgba(0, 0, 0, 0)');

  const group = (await sheet
    .getByRole('button', { name: 'Delete' })
    .evaluate((el) => {
      const { x, y, width, height } =
        el.parentElement!.parentElement!.getBoundingClientRect();
      return { x, y, width, height };
    }))!;
  const cancel = (await sheet
    .getByRole('button', { name: 'Cancel' })
    .boundingBox())!;

  expect(cancel.y).toBeGreaterThan(group.y + group.height);
  expect(group.x).toBeGreaterThan(0);
  expect(cancel.y + cancel.height).toBeLessThanOrEqual(844 - 34);

  const start = await centerOf(sheet.getByRole('button', { name: 'Archive' }));
  await finger.drag(start, { x: start.x, y: start.y + 150 });

  await expect(sheet).toBeHidden();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(more).toBeFocused();
});

test('a grouped sheet in a short window keeps Search and Cancel in view', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.setViewportSize({ width: 390, height: 460 });
  await page.goto('/components/ActionSheet');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await finger.tap(
    await centerOf(page.getByRole('switch', { name: 'Show search' }).nth(1)),
  );
  await finger.tap(await centerOf(button('More').nth(1)));
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });
  const search = sheet.getByRole('searchbox');
  const cancel = sheet.getByRole('button', { name: 'Cancel' });

  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(cancel).toBeInViewport({ ratio: 1 });

  // The list scrolls, not the sheet.
  await sheet.getByRole('button', { name: 'Delete' }).scrollIntoViewIfNeeded();

  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(cancel).toBeInViewport({ ratio: 1 });

  // The keyboard shrinks the visible area and pans it down the page.
  await finger.tap(await centerOf(search));
  await setVisualViewport(page, 300, 160);

  await expect
    .poll(async () => (await search.boundingBox())!.y)
    .toBeGreaterThanOrEqual(160);

  const box = (await cancel.boundingBox())!;

  expect(box.y + box.height).toBeLessThanOrEqual(460);

  await finger.tap(await centerOf(cancel));

  await expect(sheet).toBeHidden();
});

test('a grouped popover on a tablet stays above the keyboard', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/components/ActionSheet');
  await finger.tap(
    await centerOf(page.getByRole('switch', { name: 'Show search' }).nth(1)),
  );
  const more = page.getByRole('button', { name: 'More', exact: true }).nth(1);
  await finger.tap(await centerOf(more));
  const sheet = page.getByRole('dialog', { name: 'Summer trip' });
  const search = sheet.getByRole('searchbox');
  await finger.tap(await centerOf(search));
  // The keyboard leaves 380px, and pans the visible area 120px down.
  await setVisualViewport(page, 380, 120);

  await expect
    .poll(async () => {
      const box = (await sheet.boundingBox())!;
      return box.y >= 120 && box.y + box.height <= 500;
    })
    .toBe(true);

  // The last action can be reached and picked with the keyboard open.
  const remove = sheet.getByRole('button', { name: 'Delete' });
  await remove.scrollIntoViewIfNeeded();
  const target = (await remove.boundingBox())!;

  expect(target.y).toBeGreaterThanOrEqual(120);
  expect(target.y + target.height).toBeLessThanOrEqual(500);

  // With the keyboard closed it is next to More again.
  await setVisualViewport(page, 768, 0);

  await expect
    .poll(async () => {
      const button = (await more.boundingBox())!;
      const box = (await sheet.boundingBox())!;
      return (
        box.y >= button.y + button.height || box.y + box.height <= button.y
      );
    })
    .toBe(true);

  await finger.tap(await centerOf(remove));

  await expect(
    page.getByRole('dialog', { name: 'Delete Summer trip?' }),
  ).toBeVisible();
});

test('a confirmation after an action returns focus to the original trigger', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/ActionSheet');
  // The first More, in the Default story. Grouped has one too.
  const more = page.getByRole('button', { name: 'More', exact: true }).first();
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
  // The keyboard can shrink the visible area and pan it down the page.
  await setVisualViewport(page, 420, 150);

  await expect
    .poll(() => sheet.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBe(570);
  expect((await search.boundingBox())!.y).toBeGreaterThanOrEqual(150);

  const cancel = (await button('Cancel').boundingBox())!;

  expect(cancel.y + cancel.height).toBeLessThanOrEqual(570);
  await expect(search).toBeFocused();

  await page.keyboard.type('sale');
  await finger.tap(await centerOf(button('Sales')));

  await expect(sheet).toBeHidden();
  await expect(page.getByText('Summer trip is in Sales.')).toBeVisible();
  await expect(move).toBeFocused();
});

test('a command palette follows the visible area when the keyboard pans it', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/CommandPalette');
  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Open command palette' })),
  );
  const palette = page.getByRole('dialog', { name: 'Commands' });
  const search = palette.getByRole('combobox');

  await expect(search).toBeFocused();

  const top = () => palette.evaluate((el) => el.getBoundingClientRect().top);

  // It slides in. Measure once it has stopped.
  await expect(palette).toHaveCSS('transform', 'none');

  // The theme's extra small spacing from the top, 4px in the default theme.
  const startTop = await top();

  expect(startTop).toBe(4);

  // The keyboard can shrink the visible area and pan it down the page.
  await setVisualViewport(page, 420, 150);

  await expect.poll(top).toBe(150 + startTop);
  expect((await search.boundingBox())!.y).toBeGreaterThanOrEqual(150);

  const bottom = await palette.evaluate(
    (el) => el.getBoundingClientRect().bottom,
  );

  expect(bottom).toBeLessThanOrEqual(570);

  const list = palette.getByRole('listbox');
  const last = list.getByRole('option').last();
  await last.scrollIntoViewIfNeeded();
  const lastBox = (await last.boundingBox())!;

  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(570);
  await expect(search).toBeFocused();

  // With the keyboard closed, it is back at the top.
  await setVisualViewport(page, 844);

  await expect.poll(top).toBe(startTop);

  // Backspace keeps focus in the search field, and the Close button is a
  // visible 44px tap target on phones.
  await page.keyboard.type('set');
  await page.keyboard.press('Backspace');

  await expect(search).toBeFocused();
  await expect(search).toHaveValue('se');

  const close = palette.getByRole('button', { name: 'Close' });
  const closeBox = (await close.boundingBox())!;

  expect(closeBox.width).toBeGreaterThanOrEqual(44);
  expect(closeBox.height).toBeGreaterThanOrEqual(44);

  await finger.tap(await centerOf(close));

  await expect(palette).toBeHidden();
});

test('a drag on a command palette over the keyboard moves only its list', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/components/CommandPalette');
  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Open command palette' })),
  );
  const palette = page.getByRole('dialog', { name: 'Commands' });
  const search = palette.getByRole('combobox');
  const list = palette.getByRole('listbox');

  await expect(palette).toHaveCSS('transform', 'none');

  await setVisualViewport(page, 300, 150);

  await expect
    .poll(() => list.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(50);

  // Chrome has no keyboard here that lets a finger move the page, as iOS does.
  // So read if the page is told to stay.
  await page.evaluate(() => {
    window.addEventListener('touchmove', (event) => {
      document.body.dataset.held = String(event.defaultPrevented);
    });
  });
  const held = () => page.evaluate(() => document.body.dataset.held);
  const field = await centerOf(search);

  await finger.drag(field, { x: field.x, y: field.y + 80 });

  expect(await held()).toBe('true');
  await expect(search).toBeFocused();

  const item = await centerOf(list);

  // The list is at its top, so only the page could move.
  expect(await list.evaluate((el) => el.scrollTop)).toBe(0);

  await page.evaluate(() => delete document.body.dataset.held);
  await finger.drag(item, { x: item.x, y: item.y + 80 });

  expect(await held()).toBe('true');

  await finger.drag(item, { x: item.x, y: item.y - 80 });

  expect(await held()).toBe('false');
  await expect
    .poll(() => list.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(20);

  await page.waitForTimeout(400);
  await finger.tap(
    await centerOf(palette.getByRole('button', { name: 'Close' })),
  );

  await expect(palette).toBeHidden();
});

test('a command palette highlights the first enabled match and keeps focus on Backspace in touch Safari', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
    Object.defineProperty(navigator, 'vendor', {
      get: () => 'Apple Computer, Inc.',
    });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
  });
  const finger = await fingers(page);
  await page.goto('/components/CommandPalette');
  const open = page.getByRole('button', { name: 'Open command palette' });
  await finger.tap(await centerOf(open));
  const palette = page.getByRole('dialog', { name: 'Commands' });
  const search = palette.getByRole('combobox');
  const list = palette.getByRole('listbox');
  const option = (name: string) => palette.getByRole('option', { name });
  const transparent = 'rgba(0, 0, 0, 0)';
  const expectInList = async (name: string) => {
    await expect
      .poll(async () => {
        const listBox = await list.boundingBox();
        const itemBox = await option(name).boundingBox();
        return (
          listBox != null &&
          itemBox != null &&
          itemBox.y >= listBox.y - 1 &&
          itemBox.y + itemBox.height <= listBox.y + listBox.height + 1
        );
      })
      .toBe(true);
  };

  await expect(search).toBeFocused();
  // Ariakit turns virtualFocus off on touch Safari.
  await expect(search).not.toHaveAttribute('aria-activedescendant');
  // The first enabled result is visibly highlighted while the field has focus.
  await expect(option('Dashboard')).not.toHaveCSS(
    'background-color',
    transparent,
  );
  await expect(option('Projects')).toHaveCSS('background-color', transparent);

  // Filtering to a disabled item leaves nothing highlighted, and Backspace
  // keeps focus in the search field.
  await page.keyboard.type('delete');

  await expect(option('Delete project')).toHaveCSS(
    'background-color',
    transparent,
  );

  await page.keyboard.press('Enter');

  await expect(palette).toBeVisible();

  for (let i = 0; i < 'delete'.length; i++) {
    await page.keyboard.press('Backspace');

    await expect(search).toBeFocused();
  }

  await expect(search).toHaveValue('');

  // Filtering highlights the new first enabled match, and arrow navigation
  // moves the highlight to the next option.
  await page.keyboard.type('pro');

  await expect(option('Projects')).not.toHaveCSS(
    'background-color',
    transparent,
  );
  await expect(option('New project')).toHaveCSS(
    'background-color',
    transparent,
  );

  await page.keyboard.press('ArrowDown');

  await expect(option('Projects')).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(palette).toBeHidden();
  await expect(page.getByText('Page: Projects.')).toBeVisible();

  // Reopen in a short viewport: scrolling down via arrow keys and refocusing
  // the search field scrolls the default match back into view, and Enter runs
  // it.
  await finger.tap(await centerOf(open));

  await expect(search).toBeFocused();

  await setVisualViewport(page, 220);

  await expect
    .poll(() => list.evaluate((el) => el.clientHeight))
    .toBeLessThan(200);

  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('ArrowDown');
  }

  await expect(option('Use dark colors')).toBeFocused();
  await expect
    .poll(() => list.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);

  await finger.tap(await centerOf(search));

  await expect(search).toBeFocused();
  await expect(option('Dashboard')).not.toHaveCSS(
    'background-color',
    transparent,
  );

  await expectInList('Dashboard');

  // Shrinking the viewport further keeps the highlighted option in view.
  await setVisualViewport(page, 180);
  await expectInList('Dashboard');
  await page.keyboard.press('Enter');

  await expect(palette).toBeHidden();
  await expect(page.getByText('Page: Dashboard.')).toBeVisible();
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

async function openNavigationStack(page: Page, name: string) {
  await page.goto('/components/MobileNavigationStack');
  const stack = page.getByRole('region', { name });

  await expect(stack).toBeVisible();

  // The heading can wrap as its font loads and move a different row
  // under the tap. Wait for the layout before taking coordinates.
  await page.evaluate(() => document.fonts.ready);
  return stack;
}

// Pause each slide before the first paint, including a reversal. The test
// can then check the two surfaces without racing the transition duration.
async function holdNavigationSlides(stack: Locator) {
  await stack.evaluate((el) => {
    new MutationObserver(() => {
      for (const panel of el.children) {
        for (const slide of [
          ...panel.getAnimations(),
          ...panel.lastElementChild!.getAnimations(),
        ]) {
          if (
            slide instanceof CSSTransition &&
            /transform|opacity/.test(slide.transitionProperty) &&
            slide.playState === 'running'
          ) {
            slide.pause();
            slide.currentTime = Number(slide.effect!.getTiming().duration) / 5;
          }
        }
      }
    }).observe(el, {
      childList: true,
      attributes: true,
      attributeFilter: ['inert'],
      subtree: true,
    });
  });
}

for (const dir of ['ltr', 'rtl', 'CSS rtl']) {
  test(`navigation slides, moves the list along and reverses on Escape in ${dir}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const finger = await fingers(page);
    const trips = await openNavigationStack(page, 'Trip notes');
    await trips.evaluate((el, direction) => {
      if (direction === 'CSS rtl') {
        el.style.direction = 'rtl';
      } else {
        el.setAttribute('dir', direction);
      }
    }, dir);
    await holdNavigationSlides(trips);
    const panels = trips.locator(':scope > div');
    const list = panels.first();
    const editor = panels.nth(1);
    const city = trips.getByRole('button', { name: 'Rome' });
    const point = await centerOf(city);
    const origin = (await list.boundingBox())!;
    const offset = async () => {
      const box = (await editor.boundingBox())!;
      return ((box.x - origin.x) / box.width) * (dir === 'ltr' ? 1 : -1);
    };

    // The list goes 30% to the side while the editor comes in, on the same
    // curve, and gets darker.
    const expectListAlong = async (entered: number) => {
      const box = (await list.boundingBox())!;
      const moved = ((origin.x - box.x) / box.width) * (dir === 'ltr' ? 1 : -1);

      expect(moved).toBeCloseTo(0.3 * entered, 2);
      expect(
        await list.evaluate((el) =>
          Number(getComputedStyle(el.lastElementChild!).opacity),
        ),
      ).toBeCloseTo(entered, 1);
    };
    await finger.tap(point);

    await expect(editor).toBeVisible();

    const entering = await offset();

    expect(entering).toBeGreaterThan(0);
    expect(entering).toBeLessThan(1);

    await expectListAlong(1 - entering);

    await expect(list.locator(':scope > [tabindex]')).toHaveJSProperty(
      'inert',
      true,
    );

    const draft = trips.getByRole('textbox');
    await draft.fill('Visit the Pantheon');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');

    await expect(city).toBeFocused();
    await expect(editor.locator(':scope > [tabindex]')).toHaveJSProperty(
      'inert',
      true,
    );
    expect(await offset()).toBeGreaterThan(entering);
    expect(await offset()).toBeLessThan(1);

    await expectListAlong(1 - (await offset()));

    // Reopen before the old pop finishes, then cancel a fresh pop.
    await page.keyboard.press('Enter');

    await expect(editor.locator(':scope > [tabindex]')).toHaveJSProperty(
      'inert',
      false,
    );
    await expect(draft).toHaveValue('Visit the Pantheon');

    await editor.evaluate((el) => el.getAnimations()[0].finish());

    await expect.poll(offset).toBeCloseTo(0);

    const back = trips.getByRole('button', { name: 'All trips' });
    await finger.tap(await centerOf(back));

    await expect(city).toBeFocused();
    expect(await offset()).toBeGreaterThan(0);

    await editor.evaluate((el) => el.getAnimations()[0].cancel());

    await expect(panels).toHaveCount(1);
    await expect(city).toBeInViewport();
    expect(await list.boundingBox()).toEqual(origin);
  });
}

async function countClicks(button: Locator) {
  const clicks = await button.evaluateHandle((el) => {
    const taps = { count: 0 };
    el.addEventListener('click', () => taps.count++);
    return taps;
  });
  return () => clicks.evaluate((taps) => taps.count);
}

test('a departing editor blocks taps only where it still covers the list', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  const trips = await openNavigationStack(page, 'Trip notes');
  await trips.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  await holdNavigationSlides(trips);
  const city = trips.getByRole('button', { name: 'Amsterdam' });
  const { y } = await centerOf(city);
  const panels = trips.locator(':scope > div');
  const editor = panels.nth(1);
  const finish = () => editor.evaluate((el) => el.getAnimations()[0].finish());
  const box = (await panels.first().boundingBox())!;
  const covered = { x: box.x + box.width - 24, y };
  const exposed = { x: box.x + 24, y };
  const draft = trips.getByRole('textbox');
  await finger.tap(covered);
  await finish();
  await draft.fill('Canal walk');
  const back = trips.getByRole('button', { name: 'All trips' });
  await finger.tap(await centerOf(back));

  await expect(city).toBeFocused();

  const edge = (await editor.boundingBox())!.x;

  expect(edge).toBeGreaterThan(exposed.x);
  expect(edge).toBeLessThan(covered.x);

  const clicks = await countClicks(city);
  await finger.tap(covered);

  expect(await clicks()).toBe(0);
  await expect(city).toBeFocused();

  await finger.tap(exposed);

  expect(await clicks()).toBe(1);
  await expect(draft).toHaveValue('Canal walk');

  await finish();

  await finger.tap(await centerOf(back));

  await expect(city).toBeFocused();

  await finish();

  await expect(panels).toHaveCount(1);

  await finger.tap(covered);

  expect(await clicks()).toBe(2);
  await expect(draft).toHaveValue('');
});

for (const direction of ['push', 'pop']) {
  test(`a tap starting on an inactive view cannot click through a moving ${direction}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const finger = await fingers(page);
    const trips = await openNavigationStack(page, 'Trip notes');
    await trips.evaluate((el) =>
      el.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await holdNavigationSlides(trips);
    const city = trips.getByRole('button', { name: 'Amsterdam' });
    await finger.tap(await centerOf(city));
    const panels = trips.locator(':scope > div');
    const editor = panels.nth(1);
    const finish = () =>
      editor.evaluate((el) => el.getAnimations()[0].finish());
    if (direction === 'pop') {
      await finish();
      await finger.tap(
        await centerOf(trips.getByRole('button', { name: 'All trips' })),
      );
    }
    const button =
      direction === 'push'
        ? trips.getByRole('button', { name: 'Preview' })
        : city;
    const box = (await trips.boundingBox())!;
    const target = (await button.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: target.y + target.height / 2 };
    // Move the slide across the tap while the finger is down, leaving it
    // paused so the browser has to hit test the newly exposed control.
    await editor.evaluate((el) => {
      const slide = el.getAnimations()[0];
      const duration = Number(slide.effect!.getTiming().duration);
      slide.currentTime = duration / 10;
      document.addEventListener(
        'touchstart',
        () => {
          slide.currentTime = duration * 0.9;
        },
        { once: true },
      );
    });
    const inactive = direction === 'push' ? panels.first() : editor;

    expect(
      await inactive.evaluate(
        (el, { x, y }) => document.elementFromPoint(x, y) === el,
        point,
      ),
    ).toBe(true);

    const clicks = await countClicks(button);
    await finger.tap(point);

    expect(await clicks()).toBe(0);
    expect(
      await button.evaluate(
        (el, { x, y }) => el.contains(document.elementFromPoint(x, y)),
        point,
      ),
    ).toBe(true);

    await finish();
    await finger.tap(point);

    expect(await clicks()).toBe(1);
  });

  test(`edge swipe waits for a ${direction} to settle`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const finger = await fingers(page);
    const trips = await openNavigationStack(page, 'Trip notes');
    await finger.tap(
      await centerOf(page.getByText('Enable swipe-back', { exact: true })),
    );
    await trips.evaluate((el) =>
      el.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await holdNavigationSlides(trips);
    await finger.tap(
      await centerOf(trips.getByRole('button', { name: 'Amsterdam' })),
    );
    const panels = trips.locator(':scope > div');
    const editor = panels.nth(1);
    const moving = panels.last();
    const finish = () =>
      moving.evaluate((el) => el.getAnimations()[0].finish());
    if (direction === 'pop') {
      await finish();
      await finger.tap(
        await centerOf(trips.getByRole('button', { name: 'Preview' })),
      );

      await expect(panels).toHaveCount(3);

      await finish();
      await finger.tap(
        await centerOf(trips.getByRole('button', { name: 'Back to notes' })),
      );

      await expect(
        trips.getByRole('button', { name: 'Preview' }),
      ).toBeFocused();
    }
    const box = (await editor.boundingBox())!;
    const y = box.y + box.height - 28;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + 8, y }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: box.x + 32, y }],
    });

    expect((await editor.boundingBox())!.x).toBeCloseTo(box.x);

    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchCancel',
      touchPoints: [],
    });
    await finish();

    await expect(panels).toHaveCount(2);
    await expect(editor).toHaveCSS('transform', 'none');

    const x = (await editor.boundingBox())!.x + 8;
    await finger.drag({ x, y }, { x: x + 240, y });

    await expect(editor).toHaveCount(0);
    await expect(
      trips.getByRole('button', { name: 'Amsterdam' }),
    ).toBeFocused();
  });
}

test('Escape keeps a draft while typing in Trip Notes', async ({ page }) => {
  const trips = await openNavigationStack(page, 'Trip notes');
  const city = trips.getByRole('button', { name: 'Bergen' });
  await city.click();
  const draft = trips.getByRole('textbox');
  await draft.fill('Walk up Mount Fløyen');
  await page.keyboard.press('Escape');

  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('Walk up Mount Fløyen');

  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');

  await expect(city).toBeFocused();
});

for (const mode of ['reduced motion', 'opt out', 'no CSS transition']) {
  test(`navigation is instant with ${mode}`, async ({ page }) => {
    const trips = await openNavigationStack(page, 'Trip notes');
    if (mode !== 'reduced motion') {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    if (mode === 'opt out') {
      const finger = await fingers(page);
      await finger.tap(
        await centerOf(page.getByText('Animate navigation', { exact: true })),
      );
    } else if (mode === 'no CSS transition') {
      await page.addStyleTag({ content: '* { transition: none !important }' });
    }
    await holdNavigationSlides(trips);
    const panels = trips.locator(':scope > div');
    await trips.getByRole('button', { name: 'Rome' }).click();

    await expect(panels).toHaveCount(2);
    await expect(panels.last()).toHaveCSS('transform', 'none');

    await page.keyboard.press('Escape');

    await expect(panels).toHaveCount(1);
  });
}

test('Back restores the draft, focus and list scroll position', async ({
  page,
}) => {
  const finger = await fingers(page);
  const trips = await openNavigationStack(page, 'Trip notes');
  const city = trips.getByRole('button', { name: 'Rome' });
  const list = trips.locator(':scope > div > [tabindex]').first();
  const point = await centerOf(city);
  const scrollTop = await list.evaluate((el) => el.scrollTop);

  expect(scrollTop).toBeGreaterThan(0);

  await finger.tap(point);
  const draft = trips.getByRole('textbox', { name: 'Notes for Rome' });
  await draft.fill('Bring a picnic');
  const preview = trips.getByRole('button', { name: 'Preview' });
  await finger.tap(await centerOf(preview));

  await expect(
    trips.getByText('Bring a picnic', { exact: true }).last(),
  ).toBeVisible();

  await page.keyboard.press('Tab');
  const back = trips.getByRole('button', { name: 'Back to notes' });

  await expect(back).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(preview).toBeFocused();
  await expect(draft).toHaveValue('Bring a picnic');

  await finger.tap(
    await centerOf(trips.getByRole('button', { name: 'All trips' })),
  );

  await expect(city).toBeFocused();
  expect(await list.evaluate((el) => el.scrollTop)).toBe(scrollTop);
});

test('a view focused after a tap or a swipe has no focus ring, after a key it has', async ({
  page,
}) => {
  // Safari on iOS does not focus a button on a tap. Do the same here, so the
  // view is focused from the page body.
  await page.addInitScript(() =>
    document.addEventListener('mousedown', (e) => e.preventDefault(), true),
  );
  const finger = await fingers(page);
  const trips = await openNavigationStack(page, 'Trip notes');
  // Chrome focuses a switch from its label, and the browser remembers
  // that focus. Turn it on without focus, like a tap in Safari on iOS.
  await page
    .getByRole('switch', { name: 'Enable swipe-back' })
    .evaluate((el: HTMLElement) => el.click());
  const views = trips.locator(':scope > div > [tabindex]');
  const editor = views.nth(1);
  const expectRing = async (view: Locator, outline: 'none' | 'solid') => {
    await expect(view).toBeFocused();
    await expect(view).toHaveCSS('outline-style', outline);
  };
  const rome = trips.getByRole('button', { name: 'Rome' });
  const draft = trips.getByRole('textbox', { name: 'Notes for Rome' });
  await finger.tap(await centerOf(rome));

  await expect(draft).toBeVisible();

  await expectRing(editor, 'none');
  await page.keyboard.press('ArrowDown');
  await expectRing(editor, 'solid');

  // A field that gets focus back keeps the browser's own ring.
  await draft.focus();
  await finger.tap(
    await centerOf(trips.getByRole('button', { name: 'Preview' })),
  );
  await finger.tap(
    await centerOf(trips.getByRole('button', { name: 'Back to notes' })),
  );

  await expect(draft).toBeFocused();
  expect(await draft.evaluate((el) => el.matches(':focus-visible'))).toBe(true);

  await trips.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  const box = (await trips.boundingBox())!;
  const from = { x: box.x + 10, y: box.y + box.height * 0.7 };
  await finger.drag(from, { x: from.x + 240, y: from.y });

  await expect(draft).toHaveCount(0);

  await expectRing(views.first(), 'none');

  await rome.focus();
  await page.keyboard.press('Enter');
  await expectRing(editor, 'solid');

  // A swipe on a view focused with the keyboard hides its ring.
  const left = (await editor.boundingBox())!.x;
  await finger.startSwipe(from);

  await expect
    .poll(async () => (await editor.boundingBox())!.x)
    .toBeCloseTo(left + 110, 0);

  await expectRing(editor, 'none');
  await finger.cancelSwipe();

  await expect(draft).toBeVisible();

  await page.keyboard.press('ArrowDown');
  await expectRing(editor, 'solid');
});

test('edge swipe previews, cancels and goes back just one view', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  const trips = await openNavigationStack(page, 'Trip notes');
  await finger.tap(
    await centerOf(page.getByText('Enable swipe-back', { exact: true })),
  );
  await finger.tap(
    await centerOf(trips.getByRole('button', { name: 'Bergen' })),
  );
  const draft = trips.getByRole('textbox');

  await expect(trips.locator(':scope > div').nth(1)).toHaveCSS(
    'transform',
    'none',
  );

  const note = 'Visit the fish market. '.repeat(60).trim();
  await draft.fill(note);
  await finger.tap(
    await centerOf(trips.getByRole('button', { name: 'Preview' })),
  );
  const back = trips.getByRole('button', { name: 'Back to notes' });

  await expect(back).toBeVisible();

  const top = trips.locator(':scope > div').nth(2);

  await expect(top).toHaveCSS('transform', 'none');

  await trips.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  const box = (await trips.boundingBox())!;
  const from = { x: box.x + 10, y: box.y + box.height * 0.7 };
  const left = await top.evaluate((el) => el.getBoundingClientRect().left);
  await finger.startSwipe(from);

  await expect
    .poll(() => top.evaluate((el) => el.getBoundingClientRect().left))
    .toBeCloseTo(left + 110, 0);

  // The editor under the finger is laid out but cannot take focus.
  const covered = trips.locator('textarea');

  await expect(covered).toBeVisible();

  await covered.evaluate((el) => el.focus());

  await expect(covered).not.toBeFocused();

  await finger.cancelSwipe();

  await expect
    .poll(() => top.evaluate((el) => el.getBoundingClientRect().left))
    .toBe(left);
  await expect(back).toBeVisible();

  await finger.drag(from, { x: from.x + 240, y: from.y });

  await expect(back).toHaveCount(0);
  await expect(draft).toHaveValue(note);

  const preview = trips.getByRole('button', { name: 'Preview' });

  await expect(preview).toBeFocused();

  await finger.tap(await centerOf(preview));

  await expect(back).toBeVisible();
  await expect(top).toHaveCSS('transform', 'none');

  await finger.drag(from, { x: from.x + 2, y: from.y - 130 });

  await expect
    .poll(() =>
      top.locator(':scope > [tabindex]').evaluate((el) => el.scrollTop),
    )
    .toBeGreaterThan(0);
  await expect(back).toBeAttached();
});

test('React Router handles browser Back without an extra pop or slide', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  const account = await openNavigationStack(page, 'Account');
  const edit = account.getByRole('link', { name: 'Edit profile' });
  await finger.tap(await centerOf(edit));

  await expect(page).toHaveURL(/\?page=profile$/);

  const profile = account.getByRole('textbox', { name: 'Display name' });

  await expect(profile).toBeVisible();

  await account.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  const box = (await account.boundingBox())!;
  const from = { x: box.x + 8, y: box.y + box.height - 30 };
  await finger.drag(from, { x: from.x + 240, y: from.y });

  await expect(profile).toBeVisible();

  const slides = await account.evaluateHandle((el) => {
    const transitions: string[] = [];
    el.addEventListener('transitionrun', (event) => {
      if ((event as TransitionEvent).propertyName === 'transform') {
        transitions.push('slide');
      }
    });
    return transitions;
  });
  await page.goBack();

  await expect(page).toHaveURL(/\/components\/MobileNavigationStack$/);
  await expect(profile).toHaveCount(0);
  await expect(edit).toBeFocused();
  expect(await slides.jsonValue()).toEqual([]);

  await page.goForward();

  await expect(profile).toBeVisible();
});

test('React Router keeps a swiped profile off screen until browser Back updates the location', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finger = await fingers(page);
  const account = await openNavigationStack(page, 'Account');
  await finger.tap(
    await centerOf(
      page.getByText('Enable profile swipe-back', { exact: true }),
    ),
  );
  const edit = account.getByRole('link', { name: 'Edit profile' });
  await finger.tap(await centerOf(edit));

  await expect(page).toHaveURL(/\?page=profile$/);

  await account.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  const box = (await account.boundingBox())!;
  const from = { x: box.x + 8, y: box.y + box.height - 30 };
  // Hold the history traversal until we have checked the parked view.
  await page.clock.install();
  const historyBack = await page.evaluateHandle(() => {
    const go = history.go.bind(history);
    const calls: (number | undefined)[] = [];
    history.go = (delta) => {
      calls.push(delta);
    };
    return {
      calls,
      resume() {
        history.go = go;
        go(calls[0]);
      },
    };
  });
  await finger.drag(from, { x: from.x + 240, y: from.y });

  await expect.poll(() => historyBack.evaluate((h) => h.calls)).toEqual([-1]);

  await page.clock.fastForward(1000);
  const profile = account.locator(':scope > :last-child');
  await profile.evaluate((el) =>
    Promise.allSettled(
      el.getAnimations().map((animation) => animation.finished),
    ),
  );

  await expect(profile.locator(':scope > [tabindex]')).toHaveJSProperty(
    'inert',
    true,
  );

  const edge = await account
    .locator(':scope > :first-child')
    .evaluate((el) => el.getBoundingClientRect().right);

  expect(
    await profile.evaluate((el) => el.getBoundingClientRect().left),
  ).toBeCloseTo(edge);

  await historyBack.evaluate((h) => h.resume());

  await expect(page).toHaveURL(/\/components\/MobileNavigationStack$/);
  await expect(edit).toBeFocused();

  await page.goForward();

  await expect(
    account.getByRole('textbox', { name: 'Display name' }),
  ).toBeVisible();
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

// Everything that can be tapped in the story frames of a page that is
// smaller than 44px, as `<tag> "<name>" <width>x<height>`. It runs in the
// page, so it must not use anything from outside. `areas` is a selector for
// the parts of the page to look in.
//
// What is measured is the box the finger hits. A text field is its
// visible box (the `_inputContainer_` of Input, 44px with its border), not
// the `<input>` inside. A checkbox, radio or file input (FileInput) that
// is hidden or smaller than 44px is tapped on its labels, and a tap on any
// of them counts. A file input can have a label text above its drop area, so
// its biggest label is measured. Elements that are visually hidden (clipped
// to 1px, like `dmk-visually-hidden`, or moved off the page) are left out, as
// a finger can not tap them. Links in running text are left out too, as WCAG
// allows.
function smallTapTargets(areas: string): string[] {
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

  // Clipped to nothing, like `dmk-visually-hidden` and VisuallyHidden, or
  // squeezed into 1px with the rest cut off.
  const visuallyHidden = (element: Element) => {
    for (let e: Element | null = element; e; e = e.parentElement) {
      const style = getComputedStyle(e);
      const rect = e.getBoundingClientRect();
      // `clip` is old, but it is what the library uses.
      const clip = style.getPropertyValue('clip').replace(/[\s,]/g, '');
      if (
        (style.position === 'absolute' || style.position === 'fixed') &&
        clip === 'rect(0px0px0px0px)'
      ) {
        return true;
      }
      if (style.clipPath === 'inset(50%)') {
        return true;
      }
      if (style.overflow !== 'visible' && rect.width <= 1 && rect.height <= 1) {
        return true;
      }
    }
    return false;
  };

  // The elements a tap on the control can land on. The first one is
  // measured. Null when there is nothing a finger can tap.
  const tapped = (control: Element): Element[] | null => {
    const hidden = visuallyHidden(control);
    if (
      control instanceof HTMLInputElement &&
      (control.type === 'checkbox' ||
        control.type === 'radio' ||
        control.type === 'file')
    ) {
      const rect = control.getBoundingClientRect();
      const labels = [...(control.labels ?? [])].filter(
        (label) => !visuallyHidden(label),
      );
      if (control.type === 'file') {
        const area = (label: Element) => {
          const { width, height } = label.getBoundingClientRect();
          return width * height;
        };
        labels.sort((a, b) => area(b) - area(a));
      }
      if (
        labels.length > 0 &&
        (hidden || rect.width < size || rect.height < size)
      ) {
        return [labels[0], control, ...labels.slice(1)];
      }
      return hidden ? null : [control, ...labels];
    }
    if (hidden) {
      return null;
    }
    const field =
      control.matches('input, textarea, select') &&
      control.closest('[class*="_inputContainer_"]');
    return [field || control];
  };

  const nameOf = (control: Element) =>
    (
      control.getAttribute('aria-label') ??
      (control instanceof HTMLInputElement ? control.labels?.[0] : null)
        ?.textContent ??
      control.textContent ??
      ''
    )
      .trim()
      .slice(0, 30);

  const found: string[] = [];

  for (const area of document.querySelectorAll(areas)) {
    for (const control of area.querySelectorAll(selector)) {
      if (control.closest('[inert], [aria-hidden="true"]')) {
        continue;
      }
      const targets = tapped(control);
      if (!targets) {
        continue;
      }
      const element = targets[0];
      // Points off the screen hit nothing.
      element.scrollIntoView({ block: 'center', inline: 'center' });
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (
        rect.width === 0 ||
        rect.height === 0 ||
        style.visibility === 'hidden' ||
        // Still off the screen after scrolling, like a field positioned
        // outside the page.
        rect.right <= 0 ||
        rect.bottom <= 0 ||
        rect.left >= innerWidth ||
        rect.top >= innerHeight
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
        return hit != null && targets.some((target) => target.contains(hit));
      });
      if (!hits) {
        found.push(
          `${control.tagName.toLowerCase()} "${nameOf(control)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
        );
      }
    }
  }
  return found;
}

// Only the stories themselves, not their titles and source around them.
const storyAreas = 'main [class*="_viewport_"]';

// The check itself, on a page made for it: it finds the small ones and
// leaves out what only looks small to a test.
test('the tap targets check finds small ones and nothing else', async ({
  page,
}) => {
  await page.setContent(`
    <style>
      body { margin: 0; font: 16px sans-serif; }
      main div { margin-bottom: 16px; }
      .hidden {
        position: absolute; width: 1px; height: 1px; margin: -1px;
        padding: 0; border: 0; overflow: hidden; clip: rect(0, 0, 0, 0);
        white-space: nowrap;
      }
      ._inputContainer_x {
        display: flex; height: 44px; box-sizing: border-box;
        border: 1px solid gray;
      }
      ._inputContainer_x input { flex: 1; border: 0; min-width: 0; }
    </style>
    <main><section class="_viewport_x">
      <div><button style="width: 32px; height: 32px">Small</button></div>
      <div><button style="width: 44px; height: 44px">Big</button></div>
      <div>
        <label for="name">Name</label>
        <div class="_inputContainer_x"><input id="name" /></div>
      </div>
      <div><input aria-label="Search" style="height: 32px" /></div>
      <div>
        <label style="display: flex; height: 44px; align-items: center">
          <input type="checkbox" class="hidden" />Big label
        </label>
      </div>
      <div>
        <label style="display: inline-block; height: 24px">
          <input type="checkbox" class="hidden" />Small label
        </label>
      </div>
      <div>
        <label style="display: inline-block; height: 24px">
          <input type="file" class="hidden" />Change photo
        </label>
      </div>
      <div>
        <label for="big-file" style="display: block">Photos</label>
        <label style="display: block; height: 60px">
          <input id="big-file" type="file" class="hidden" />Add photos
        </label>
      </div>
      <div>
        <label for="small-file" style="display: block; width: 60px">CV</label>
        <div style="height: 40px"></div>
        <label style="display: block; height: 24px">
          <input id="small-file" type="file" class="hidden" />Add file
        </label>
      </div>
      <div><input type="radio" aria-label="No rating" class="hidden" /></div>
      <div><a href="#main" class="hidden">Skip to content</a></div>
      <div>
        <input type="radio" aria-label="Off screen"
          style="position: absolute; left: -9999px" />
      </div>
      <div id="scroller" style="width: 200px; overflow-x: auto">
        <div style="width: 600px">
          <button style="width: 32px; height: 32px">Scrolled away</button>
        </div>
      </div>
    </section></main>
  `);
  // Scrolled sideways, so the button starts off screen. Scrolling to it
  // must bring it back, and then it is too small.
  await page.locator('#scroller').evaluate((scroller) => {
    scroller.scrollLeft = 400;
  });

  const found = await page.evaluate(smallTapTargets, storyAreas);

  expect(found.map((target) => target.replace(/ \d+x\d+$/, ''))).toEqual([
    'button "Small"',
    'input "Search"',
    'input "Small label"',
    'input "Change photo"',
    'input "CV"',
    'button "Scrolled away"',
  ]);
});

// Everything that can be tapped in a story or a guide is at least 44px tall
// and wide, also when the box is smaller and a larger area around it takes
// the tap. Stacked menu links in a sidebar are allowed to be smaller
// (AGENTS.md). Known ones are in known-problems.json, like the problems in
// themes.spec.ts.
const tapTargetPages = [
  ...guidePages.map(({ title, path }) => ({
    story: title,
    path,
    areas: 'main article',
  })),
  ...storyPages.map((story) => ({
    story,
    path: `/components/${story}`,
    areas: storyAreas,
  })),
];

for (const { story, path, areas } of tapTargetPages) {
  test(`tap targets in ${story} are 44px`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator('main h1').first()).toHaveText(story);

    // Without this, a selector that finds nothing would pass.
    await expect(page.locator(areas).first()).toBeAttached();

    await page.waitForLoadState('networkidle');

    const small = await page.evaluate(smallTapTargets, areas);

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

// A finger on a sidebar link may start a scroll, and the browser only knows
// after pointerdown. So touch does not load a story early: only the tap
// does (usePreloadPage in src/storybook/App.tsx).
test('scrolling the sidebar with a finger loads no stories, and a tap opens one', async ({
  page,
}) => {
  const finger = await fingers(page);
  const storyRequests: string[] = [];
  page.on('request', (request) => {
    const name = /\/assets\/(\w+)\.stories-/.exec(request.url())?.[1];
    if (name) {
      storyRequests.push(name);
    }
  });
  await page.goto('/components/Badge');

  await expect(page.locator('main h1').first()).toHaveText('Badge');

  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Menu', exact: true })),
  );
  const sidebar = page.locator('aside');

  await expect(sidebar).toBeVisible();

  storyRequests.length = 0;

  const link = sidebar.getByRole('link', { name: 'Forms', exact: true });
  const from = await centerOf(link);
  await finger.drag(from, { x: from.x, y: from.y - 200 });

  // The list moved, and no story was asked for.
  await expect
    .poll(async () => (await link.boundingBox())!.y)
    .toBeLessThan(from.y - 100);

  await page.waitForTimeout(500);

  expect(storyRequests).toEqual([]);

  await finger.tap(await centerOf(link));

  await expect(page.locator('main h1').first()).toHaveText('Forms');
  expect(storyRequests).toContain('Forms');
});

test('a tap on a moving theme list only stops it, and the next tap picks the theme under the finger', async ({
  page,
}) => {
  const finger = await fingers(page);
  await page.goto('/');
  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Settings', exact: true })),
  );
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const field = settings.getByRole('combobox', { name: 'Theme' });
  await finger.tap(await centerOf(field));
  const sheet = page.getByRole('dialog', { name: 'Theme', exact: true });
  const list = sheet.getByRole('listbox');

  await expect(list).toBeVisible();

  const storedTheme = () => page.evaluate(() => localStorage.getItem('theme'));
  const before = await storedTheme();

  // On an iPhone the list can still glide when the finger lands, and Safari
  // may click an option far from the one under the finger. The page moves
  // the list itself when the finger lands, so the test does not depend on
  // the speed of a fling.
  await list.evaluate((element) => {
    element.addEventListener(
      'pointerdown',
      () => {
        element.scrollTop += 300;
      },
      { capture: true, once: true },
    );
  });
  const box = (await list.boundingBox())!;
  await finger.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await page.waitForTimeout(500);

  await expect(sheet).toBeVisible();
  expect(await storedTheme()).toBe(before);

  // Once the list stands still, a tap picks the row the user sees.
  const melonSoda = list.getByRole('option', { name: 'Melon Soda' });
  await melonSoda.evaluate(
    (option) =>
      new Promise((resolve) => {
        option
          .closest('[role="listbox"]')!
          .addEventListener('scrollend', resolve, { once: true });
        option.scrollIntoView({ block: 'center' });
      }),
  );
  await finger.tap(await centerOf(melonSoda));

  await expect(sheet).toBeHidden();
  await expect(field).toHaveText('Melon Soda');
  expect(await storedTheme()).toBe('"melon-soda"');
});

const NO_BACKGROUND = 'rgba(0, 0, 0, 0)';

// iOS Safari keeps `:active` on the element where the finger landed for the
// whole scroll. Chrome drops it when the scroll starts, so the test holds
// it on.
async function keepActive(page: Page, target: Locator) {
  await target.evaluate((element) => {
    element.setAttribute('data-test-active', '');
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '[data-test-active]',
  });
  await cdp.send('CSS.forcePseudoState', {
    nodeId,
    forcedPseudoClasses: ['active'],
  });
}

// Presses `target` and gives its background 0 and 100ms after.
async function pressAndRead(page: Page, target: Locator) {
  // The transition is long until the test has it, so it can not end first on
  // a slow machine. Then it gets its own duration back, and the test sets
  // the time.
  const pressed = await target.evaluateHandle((element) => {
    const result = { backgrounds: [] as string[] };
    element.style.transitionDuration = '1000s';
    element.addEventListener(
      'transitionrun',
      () => {
        const animations = element.getAnimations();

        for (const animation of animations) {
          animation.pause();
          animation.effect!.updateTiming({ duration: 0 });
        }
        element.style.transitionDuration = '';
        for (const time of [0, 100]) {
          for (const animation of animations) {
            animation.currentTime = time;
          }
          result.backgrounds.push(getComputedStyle(element).backgroundColor);
        }
        for (const animation of animations) {
          animation.play();
        }
      },
      { once: true },
    );
    return result;
  });

  await keepActive(page, target);

  await expect
    .poll(async () => (await pressed.jsonValue()).backgrounds)
    .toHaveLength(2);

  // A color from color-mix() is see-through in another notation while the
  // transition runs.
  return (await pressed.jsonValue()).backgrounds.map((background) =>
    background.endsWith(' / 0)') ? NO_BACKGROUND : background,
  );
}

const backgroundOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundColor);

async function touches(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    ...touchPoints: Point[]
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function openPhoneMenu(page: Page) {
  const finger = await fingers(page);
  await page.goto('/components/Badge');

  await expect(page.locator('main h1').first()).toHaveText('Badge');

  await finger.tap(
    await centerOf(page.getByRole('button', { name: 'Menu', exact: true })),
  );
  const sidebar = page.locator('aside');

  await expect(sidebar).toBeVisible();

  // The menu has slid in, so the link stands still.
  await sidebar.evaluate((element) =>
    Promise.all(element.getAnimations().map(({ finished }) => finished)),
  );
  const link = sidebar.getByRole('link', { name: 'Forms', exact: true });
  const from = await centerOf(link);

  return { link, from };
}

// Rests a finger on a link in the menu until the link looks pressed.
async function pressSidebarLink(page: Page) {
  const { link, from } = await openPhoneMenu(page);
  const touch = await touches(page);

  await touch('touchStart', from);
  await keepActive(page, link);

  await expect(link).not.toHaveCSS('background-color', NO_BACKGROUND);

  return { link, from, touch };
}

test('a scroll that starts on a sidebar link does not leave it pressed', async ({
  page,
}) => {
  // Reduced motion gives every change a 0.01ms transition, so the color
  // read at once would be the old one.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { link, from, touch } = await pressSidebarLink(page);

  // Read when the scroll starts, so a background that goes later fails.
  const scroll = await link.evaluateHandle((element) => {
    const result = { background: '' };
    window.addEventListener(
      'pointercancel',
      () => {
        result.background = getComputedStyle(element).backgroundColor;
      },
      { once: true },
    );
    return result;
  });

  for (let step = 1; step <= 5; step++) {
    await touch('touchMove', { x: from.x, y: from.y - 12 * step });
  }

  await expect
    .poll(async () => (await scroll.jsonValue()).background)
    .toBe(NO_BACKGROUND);

  // The finger is still down.
  await expect(link).toHaveCSS('background-color', NO_BACKGROUND);

  // Held still before it lifts, so the list does not glide on.
  await page.waitForTimeout(150);
  await touch('touchEnd');
  await page.waitForTimeout(500);

  // The next touch presses it again.
  await touch('touchStart', await centerOf(link));

  await expect(link).not.toHaveCSS('background-color', NO_BACKGROUND);
});

test('a swipe that starts on a sidebar link and then holds still does not leave it pressed', async ({
  page,
}) => {
  const { link, from, touch } = await pressSidebarLink(page);

  // Only one move, as the browser tells about pointer capture with the next.
  await touch('touchMove', { x: from.x - 25, y: from.y });

  await expect(page.locator('aside')).toHaveCSS(
    'transform',
    'matrix(1, 0, 0, 1, -25, 0)',
  );
  await expect(link).toHaveCSS('background-color', NO_BACKGROUND);
});

test('a finger that lands on a sidebar link does not press it at once', async ({
  page,
}) => {
  // Reduced motion sets its own duration, which the test could not change.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { link } = await openPhoneMenu(page);

  expect(await pressAndRead(page, link)).toEqual([
    NO_BACKGROUND,
    NO_BACKGROUND,
  ]);

  await expect(link).not.toHaveCSS('background-color', NO_BACKGROUND);
});

// Lists that scroll in a popup. Each opens from the button or field with
// this role and name, and the finger lands on one of the items.
for (const [component, role, name, getItem] of [
  [
    'Picker',
    'combobox',
    'Fruit',
    (page) => page.locator('[role="option"]:visible').nth(2),
  ],
  [
    'DropdownMenu',
    'button',
    'Actions',
    (page) => page.getByRole('menuitem', { name: 'Duplicate' }),
  ],
  [
    'Combobox',
    'combobox',
    'Customer',
    (page) => page.locator('[role="option"]:visible').nth(1),
  ],
  [
    'CommandPalette',
    'button',
    'Open command palette',
    (page) => page.locator('[role="option"]:visible').nth(2),
  ],
  [
    'TimePicker',
    'combobox',
    'Meeting time',
    (page) =>
      page.locator('[role="option"][aria-selected="false"]:visible').nth(2),
  ],
  [
    'ActionSheet',
    'button',
    'More',
    (page) => page.getByRole('dialog').locator('button:enabled').nth(1),
  ],
] satisfies [
  string,
  'button' | 'combobox',
  string,
  (page: Page) => Locator,
][]) {
  test(`a scroll that starts in the list of ${component} does not press the item under the finger`, async ({
    page,
  }) => {
    // Reduced motion sets its own duration, which the test could not change.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const finger = await fingers(page);
    await page.goto(`/components/${component}`);
    await finger.tap(
      await centerOf(page.getByRole(role, { name, exact: true }).first()),
    );
    const item = getItem(page);

    await expect(item).toBeVisible();

    // The popup has slid in, so the item stands still.
    await item.evaluate(async (element) => {
      for (
        let parent: Element | null = element;
        parent;
        parent = parent.parentElement
      ) {
        await Promise.all(
          parent.getAnimations().map(({ finished }) => finished),
        );
      }
    });
    const from = await centerOf(item);
    const touch = await touches(page);
    const before = await backgroundOf(item);

    await touch('touchStart', from);

    // Not pressed at once, only when the finger rests on it.
    expect(await pressAndRead(page, item)).toEqual([before, before]);

    await expect(item).not.toHaveCSS('background-color', before);

    await touch('touchMove', { x: from.x, y: from.y - 25 });

    // The finger is still down.
    await expect(item).toHaveCSS('background-color', before);
  });
}

// On a page that scrolls. A row gets the look of the link in it.
for (const [component, getTarget, getLook] of [
  [
    'Button',
    (page) => page.locator('main button:enabled').first(),
    (target) => target,
  ],
  [
    'ListGroup',
    (page) => page.getByRole('link', { name: 'Long run' }),
    (target) => target.locator('xpath=ancestor::li[1]'),
  ],
  [
    'Table',
    (page) => page.locator('tbody [data-link-overlay]').first(),
    (target) => target.locator('xpath=ancestor::td[1] | ancestor::th[1]'),
  ],
] satisfies [string, (page: Page) => Locator, (target: Locator) => Locator][]) {
  test(`a scroll of the page that starts on a ${component} does not leave it pressed`, async ({
    page,
  }) => {
    await page.goto(`/components/${component}`);
    const target = getTarget(page);
    const look = getLook(target);
    const from = await centerOf(target);
    const touch = await touches(page);
    const before = await backgroundOf(look);

    await touch('touchStart', from);
    await keepActive(page, target);

    await expect(look).not.toHaveCSS('background-color', before);

    await touch('touchMove', { x: from.x, y: from.y - 25 });

    // The finger is still down.
    await expect(look).toHaveCSS('background-color', before);
  });
}
