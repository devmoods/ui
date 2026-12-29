import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const width = 390;

test.use({
  viewport: { width, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const stack = (page: Page) => page.getByTestId('stack');
const top = (page: Page) => stack(page).locator(':scope > :last-child');
const under = (page: Page) =>
  stack(page).locator(':scope > :nth-last-child(2)');

const left = (element: Locator) =>
  element.evaluate((el) => el.getBoundingClientRect().left);

/** How dark the page under is, from 0 to 1. */
const dim = (page: Page) =>
  under(page).evaluate((el) =>
    Number(getComputedStyle(el.lastElementChild!).opacity),
  );

async function openPage(page: Page, dir = 'ltr') {
  await expectCleanHydration(page, '/stack-history');
  await page.evaluate((value) => (document.documentElement.dir = value), dir);
  await page.evaluate(() => window.stackHistory!.open('#item/a'));

  await expect(page.getByTestId('page #item/a')).toBeInViewport();
  await expect(top(page)).not.toHaveAttribute('data-slide');
}

/** All of the stack has a page over it, at both edges and between. */
const hasNoGap = (page: Page) =>
  stack(page).evaluate((el) => {
    const boxes = [...el.children]
      .map((child) =>
        child.matches('[data-wrap]') ? child.firstElementChild! : child,
      )
      .filter((panel) => getComputedStyle(panel).opacity !== '0')
      .map((panel) => panel.getBoundingClientRect());
    return Array.from({ length: el.clientWidth }, (_, x) => x + 0.5).every(
      (x) => boxes.some((box) => box.left <= x && box.right >= x),
    );
  });

/** Clicks a hidden button of the page, that sets up the stack in another way. */
const setUp = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).dispatchEvent('click');

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  let last = { x: 0, y: 0 };
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [last],
    });

  return {
    down: async (x: number, y: number) => {
      last = { x, y };
      await send('touchStart');
    },
    move: async (dx: number, dy = 0, steps = 8) => {
      const from = last;
      for (let i = 1; i <= steps; i++) {
        last = { x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps };
        await send('touchMove');
      }
    },
    up: async () => {
      // Held still, so it is not a flick.
      await page.waitForTimeout(150);
      await send('touchEnd');
    },
  };
}

async function middleOf(element: Locator) {
  const box = (await element.boundingBox())!;
  return [box.x + box.width / 4, box.y + box.height / 2] as const;
}

for (const dir of ['ltr', 'rtl']) {
  const side = dir === 'ltr' ? 1 : -1;

  test(`the page under follows the finger, and half the width decides (${dir})`, async ({
    page,
  }) => {
    await openPage(page, dir);
    const touch = await finger(page);
    expect(await left(under(page))).toBeCloseTo(-0.3 * width * side, 0);
    expect(await dim(page)).toBe(1);

    await touch.down(width / 2, 700);
    await touch.move(130 * side);
    const progress = 130 / width;
    expect(await left(top(page))).toBeCloseTo(130 * side, 0);
    expect(await left(under(page))).toBeCloseTo(
      -0.3 * width * side * (1 - progress),
      0,
    );
    expect(await dim(page)).toBeCloseTo(1 - progress, 1);

    // A third of the width, and more than the 80px of a sheet.
    await touch.up();
    await expect.poll(() => left(top(page))).toBe(0);
    await expect
      .poll(() => left(under(page)))
      .toBeCloseTo(-0.3 * width * side, 0);
    await expect(page).toHaveURL(/#item\/a$/);

    await touch.down(width / 2 - 110 * side, 700);
    await touch.move(220 * side);
    await touch.up();
    await expect(page).toHaveURL(/\/stack-history$/);
    await expect(stack(page)).toHaveText('Home');
    expect(await left(top(page))).toBe(0);
    expect(
      await top(page).evaluate((el) => el.getAttribute('style') ?? ''),
    ).toBe('');
  });
}

for (const dir of ['ltr', 'rtl']) {
  test(`two quick Backs leave no gap between the pages (${dir})`, async ({
    page,
  }) => {
    await openPage(page, dir);
    await page.evaluate(() => window.stackHistory!.open('#item/b'));
    await expect(top(page)).not.toHaveAttribute('data-slide');
    // Slow slides, so the test does not depend on speed.
    await page.addStyleTag({
      content:
        '[data-slide], [data-along] { transition-duration: 60s !important }',
    });
    /** Stops the slides, a bit further. */
    const moveOn = (ms: number) =>
      stack(page).evaluate((el, step) => {
        for (const slide of el.getAnimations({ subtree: true })) {
          const time = Number(slide.currentTime) + step;
          if (time < Number(slide.effect!.getTiming().duration)) {
            slide.pause();
            slide.currentTime = time;
          } else {
            slide.finish();
          }
        }
      }, ms);
    const pages = stack(page).locator(':scope > *');

    await page.evaluate(() => window.stackHistory!.back());
    await expect(top(page)).toHaveAttribute('data-slide', 'pop');
    await moveOn(7000);
    await page.evaluate(() => window.stackHistory!.back());
    await expect(stack(page).locator('[data-slide="pop"]')).toHaveCount(2);

    for (let i = 0; i < 30 && (await pages.count()) > 1; i++) {
      expect(await hasNoGap(page)).toBe(true);
      await moveOn(3000);
    }
    await expect(pages).toHaveCount(1);
    expect(await hasNoGap(page)).toBe(true);
  });
}

for (const [from, to] of [
  ['ltr', 'rtl'],
  ['rtl', 'ltr'],
]) {
  test(`the page under changes side when ${from} becomes ${to}`, async ({
    page,
  }) => {
    const side = to === 'ltr' ? 1 : -1;
    await openPage(page, from);
    await page.evaluate((dir) => (document.documentElement.dir = dir), to);

    const touch = await finger(page);
    await touch.down(width / 2, 700);
    await touch.move(130 * side);
    expect(await left(under(page))).toBeCloseTo(
      -0.3 * width * side * (1 - 130 / width),
      0,
    );
    expect(await hasNoGap(page)).toBe(true);

    await touch.up();
    await expect.poll(() => left(top(page))).toBe(0);
    await expect
      .poll(() => left(under(page)))
      .toBeCloseTo(-0.3 * width * side, 0);

    // And without a drag first.
    await page.evaluate((dir) => (document.documentElement.dir = dir), from);
    await page.evaluate(() => window.stackHistory!.back());
    await expect(stack(page)).toHaveText('Home');
    expect(await left(top(page))).toBe(0);
  });
}

test('the page under also follows when `as` wraps each page', async ({
  page,
}) => {
  await openPage(page);
  await setUp(page, 'Wrap the pages');
  const covered = stack(page).locator('[data-covered]');
  await expect(stack(page).locator('[data-wrap]')).toHaveCount(2);
  const touch = await finger(page);

  await touch.down(40, 700);
  await touch.move(320);
  expect(await left(covered)).toBeCloseTo(-0.3 * (width - 320), 0);
  expect(await hasNoGap(page)).toBe(true);

  await touch.move(-250);
  expect(await hasNoGap(page)).toBe(true);

  await touch.up();
  await expect.poll(() => left(covered)).toBeCloseTo(-0.3 * width, 0);
  await expect(page).toHaveURL(/#item\/a$/);

  await touch.down(40, 700);
  await touch.move(320);
  await touch.up();
  await expect(page).toHaveURL(/\/stack-history$/);
  await expect(stack(page)).toHaveText('Home');
  expect(await hasNoGap(page)).toBe(true);
});

test('both pages use the same curve when the page is let go', async ({
  page,
}) => {
  await openPage(page);
  const touch = await finger(page);
  await touch.down(100, 700);
  await touch.move(120);
  // Stop both half way in the animation back.
  await stack(page).evaluate((el) => {
    window.addEventListener(
      'pointerup',
      () => {
        for (const slide of el.getAnimations({ subtree: true })) {
          slide.pause();
          slide.currentTime = Number(slide.effect!.getTiming().duration) / 4;
        }
      },
      { once: true },
    );
  });
  await touch.up();

  const x = await left(top(page));
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(120);
  expect(await left(under(page))).toBeCloseTo(-0.3 * (width - x), 0);
  expect(await dim(page)).toBeCloseTo(1 - x / width, 1);
});

test('with reduced motion only the page under the finger moves', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page);
  const touch = await finger(page);
  await touch.down(100, 700);
  await touch.move(120);

  expect(await left(top(page))).toBeCloseTo(120, 0);
  expect(await left(under(page))).toBe(0);
});

for (const [name, goesBack] of [
  ['Closed row', true],
  ['Scrolls up and down', true],
  ['Long text', true],
  ['Open row', false],
  ['Chart', false],
  ['Carousel', false],
] as const) {
  test(`a swipe on "${name}" ${goesBack ? 'goes back' : 'is left alone'}`, async ({
    page,
  }) => {
    await openPage(page);
    const [x, y] = await middleOf(page.getByText(name).first());
    const touch = await finger(page);
    await touch.down(Math.min(x, 100), Math.min(y, 700));
    await touch.move(230);

    expect(await left(top(page))).toBeCloseTo(goesBack ? 230 : 0, 0);

    await touch.up();
    await expect(page).toHaveURL(goesBack ? /\/stack-history$/ : /#item\/a$/);
  });
}

test('a swipe in a text field is left alone', async ({ page }) => {
  await openPage(page);
  const field = page.getByRole('textbox', { name: 'Message' });
  await field.scrollIntoViewIfNeeded();
  const [x, y] = await middleOf(field);
  const touch = await finger(page);
  await touch.down(x, y);
  await touch.move(200);

  expect(await left(top(page))).toBe(0);

  await touch.up();
  await expect(page).toHaveURL(/#item\/a$/);
});

for (const [area, dir, start] of [
  ['screen', 'ltr', 300],
  ['edge', 'ltr', 26],
  ['edge', 'rtl', width - 26],
] as const) {
  test(`a closed row keeps its own swipe, and the stack takes Back (${area}, ${dir})`, async ({
    page,
  }) => {
    const side = dir === 'ltr' ? 1 : -1;
    await openPage(page, dir);
    if (area === 'edge') {
      await setUp(page, 'Swipe from the edge');
    }
    const row = page.getByTestId('row');
    const moves = await row.evaluateHandle((el) => {
      const seen = { last: 0, lost: false };
      el.addEventListener('pointermove', (event) => {
        seen.last = (event as PointerEvent).clientX;
      });
      // The stack would capture the finger, or the browser would take it.
      for (const type of ['pointerleave', 'pointercancel']) {
        el.addEventListener(type, () => (seen.lost = true));
      }
      return seen;
    });
    const [, y] = await middleOf(row);
    const touch = await finger(page);

    await touch.down(start, y);
    await touch.move(-24 * side);

    // Chrome sends the last move with the next frame.
    await expect
      .poll(() => moves.jsonValue())
      .toEqual({ last: start - 24 * side, lost: false });
    expect(await left(top(page))).toBe(0);

    await touch.up();
    await touch.down(area === 'edge' ? start : 100, y);
    await touch.move(230 * side);
    expect(await left(top(page))).toBeCloseTo(230 * side, 0);

    await touch.up();
    await expect(page).toHaveURL(/\/stack-history$/);
  });
}

for (const area of ['screen', 'edge']) {
  for (const dir of ['ltr', 'rtl']) {
    test.describe(`on a ListGroupItem with actions (${area}, ${dir})`, () => {
      const side = dir === 'ltr' ? 1 : -1;
      const fromEdge = dir === 'ltr' ? 10 : width - 10;
      const rowIn = (page: Page) =>
        page.getByRole('listitem').filter({ hasText: 'Message row' });

      /** Drags the row, and says where it and the page are before it ends. */
      async function swipe(page: Page, start: number, dx: number) {
        const row = rowIn(page);
        const { y, height } = (await row.boundingBox())!;
        const before = await left(row);
        const touch = await finger(page);
        await touch.down(start, y + height / 2);
        await touch.move(dx * side);
        // Chrome sends the last move with the next frame.
        await page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(resolve)),
        );
        const moved = {
          page: await left(top(page)),
          row: (await left(row)) - before - (await left(top(page))),
        };
        await touch.up();
        return moved;
      }

      /** Where the row is when it does not slide. */
      async function expectRow(page: Page, state: 'open' | '') {
        await expect(rowIn(page)).toHaveAttribute('data-swipe-row', state);
        await expect(rowIn(page)).not.toHaveAttribute('data-row-slide');
      }

      test.beforeEach(async ({ page }) => {
        await openPage(page, dir);
        if (area === 'edge') {
          await setUp(page, 'Swipe from the edge');
        }
        await rowIn(page).scrollIntoViewIfNeeded();
      });

      for (const state of ['closed', 'open'] as const) {
        test(`a swipe from the edge goes back when it is ${state}`, async ({
          page,
        }) => {
          if (state === 'open') {
            await swipe(page, width / 2, -120);
          }
          await expectRow(page, state === 'open' ? 'open' : '');

          const moved = await swipe(page, fromEdge, 230);

          expect(moved.page).toBeCloseTo(230 * side, 0);
          expect(moved.row).toBeCloseTo(0, 0);
          await expect(page).toHaveURL(/\/stack-history$/);
        });
      }

      test('a swipe further in opens and closes the row, and the page stays', async ({
        page,
      }) => {
        const opened = await swipe(page, width / 2, -120);

        expect(opened.page).toBe(0);
        expect(opened.row * side).toBeLessThan(-80);
        await expectRow(page, 'open');

        const closed = await swipe(page, width / 2, 130);

        expect(closed.page).toBe(0);
        expect(closed.row * side).toBeGreaterThan(40);
        await expectRow(page, '');
        await expect(page).toHaveURL(/#item\/a$/);
      });
    });
  }
}

test('a finger that shakes sideways first still scrolls', async ({ page }) => {
  await openPage(page);
  const view = top(page).locator(':scope > [tabindex]');
  const touch = await finger(page);
  await touch.down(200, 700);
  await touch.move(6, 1, 3);
  await touch.move(0, -300, 12);
  await touch.up();

  await expect
    .poll(() => view.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(150);
  expect(await left(top(page))).toBe(0);
  await expect(page).toHaveURL(/#item\/a$/);
});

// Playwright has no keyboard on the screen, so set what the browser says.
async function setVisualViewport(
  page: Page,
  height: number,
  offsetTop = 0,
  scale = 1,
) {
  await page.evaluate(
    (values) => {
      const viewport = window.visualViewport!;
      for (const [key, value] of Object.entries(values)) {
        Object.defineProperty(viewport, key, { configurable: true, value });
      }
      Object.defineProperty(viewport, 'pageTop', {
        configurable: true,
        get: () => window.scrollY + viewport.offsetTop,
      });
      viewport.dispatchEvent(new Event('resize'));
    },
    { height, offsetTop, scale },
  );
}

const edgesOf = (page: Page) =>
  stack(page).evaluate((el) => {
    const { top: y, bottom } = el.getBoundingClientRect();
    return [Math.round(y), Math.round(bottom)];
  });

async function expectFieldOverFooter(page: Page) {
  const field = page.getByRole('textbox', { name: 'Message' });
  const footer = page.getByText('Footer', { exact: true });
  const box = (await field.boundingBox())!;

  expect(box.y).toBeGreaterThan(0);
  expect(box.y + box.height).toBeLessThanOrEqual(
    (await footer.boundingBox())!.y,
  );

  // It gets the tap, and not something over it.
  await field.evaluate((el) => el.blur());
  await page.touchscreen.tap(...(await middleOf(field)));

  await expect(field).toBeFocused();
}

/** As when the user scrolls, so `overlap` of the field is behind the footer. */
async function scrollFieldBehindFooter(page: Page, overlap: number) {
  const field = page.getByRole('textbox', { name: 'Message' });
  const footer = page.getByText('Footer', { exact: true });
  const getOverlap = async () => {
    const box = (await field.boundingBox())!;
    return Math.round(box.y + box.height - (await footer.boundingBox())!.y);
  };

  const by = (await getOverlap()) - overlap;
  await top(page)
    .locator(':scope > [tabindex]')
    .evaluate((el, y) => el.scrollBy(0, y), by);

  await expect.poll(getOverlap).toBe(overlap);
}

test('the stack stays over the keyboard, and follows when the page is moved', async ({
  page,
}) => {
  await openPage(page);
  const field = page.getByRole('textbox', { name: 'Message' });
  const footer = page.getByText('Footer', { exact: true });

  await field.focus();
  await expect(footer).toHaveCSS('padding-bottom', '34px');

  await setVisualViewport(page, 500);
  await expect(page.getByText('Keyboard open 344')).toBeAttached();
  expect(await edgesOf(page)).toEqual([0, 500]);
  await expect(footer).toHaveCSS('padding-bottom', '0px');
  await expectFieldOverFooter(page);

  // The keyboard gets a bar with words over it.
  await setVisualViewport(page, 440);
  expect(await edgesOf(page)).toEqual([0, 440]);
  await expectFieldOverFooter(page);
  await setVisualViewport(page, 500);

  await setVisualViewport(page, 500, 120);
  expect(await edgesOf(page)).toEqual([120, 620]);

  // Pinch zoom, and a web view that is being shown.
  await setVisualViewport(page, 250, 200, 2);
  expect(await edgesOf(page)).toEqual([120, 620]);
  await setVisualViewport(page, 0);
  expect(await edgesOf(page)).toEqual([120, 620]);

  await setVisualViewport(page, 844);
  await expect(page.getByText('Keyboard closed 0')).toBeAttached();
  expect(await edgesOf(page)).toEqual([0, 844]);
  await expect(footer).toHaveCSS('padding-bottom', '34px');
});

/**
 * The page has moved up, and rects and `scrollY` count from what the user
 * sees. A transform on the body does that to what has `position: fixed` too.
 */
const setPhone = (page: Page, height: number, moved: number) =>
  page.evaluate(
    (phone) => {
      const { body } = document;
      body.style.height = '100dvh';
      body.style.transform = phone.moved ? `translateY(${-phone.moved}px)` : '';

      for (const [target, key, value] of [
        [window, 'scrollY', phone.moved],
        [window, 'innerHeight', Math.min(844, 844 - phone.moved)],
        [window.visualViewport!, 'height', phone.height],
        [window.visualViewport!, 'offsetTop', phone.moved],
        [window.visualViewport!, 'pageTop', phone.moved],
      ] as const) {
        Object.defineProperty(target, key, { configurable: true, value });
      }

      window.visualViewport!.dispatchEvent(new Event('resize'));
      window.visualViewport!.dispatchEvent(new Event('scroll'));
    },
    { height, moved },
  );

test('a tap in a text puts the cursor there, when the page is kept still', async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const [key, value] of [
      ['vendor', 'Apple Computer, Inc.'],
      ['maxTouchPoints', 5],
    ] as const) {
      Object.defineProperty(Navigator.prototype, key, { get: () => value });
    }

    // Each time the field is asked for once more.
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (options) {
      if (options?.preventScroll && document.activeElement === this) {
        this.dataset.asked = `${Number(this.dataset.asked ?? 0) + 1}`;
      }
      focus.call(this, options);
    };
  });
  await openPage(page);
  const field = page.getByRole('textbox', { name: 'Message' });
  const text = 'mmmm '.repeat(4);
  await field.evaluate((el: HTMLInputElement, value) => {
    el.value = value;
  }, text);
  const { height } = (await field.boundingBox())!;

  await field.tap({ position: { x: 60, y: height / 2 } });

  await expect(field).toBeFocused();
  // On `focus`, `focusin`, `mouseup` and `click`.
  await expect(field).toHaveAttribute('data-asked', '4');
  const cursor = await field.evaluate((el: HTMLInputElement) => [
    el.selectionStart!,
    el.selectionEnd!,
  ]);
  expect(cursor[0]).toBeGreaterThan(0);
  expect(cursor[0]).toBeLessThan(text.length);
  expect(cursor[1]).toBe(cursor[0]);
});

test.describe('when iOS has moved the page', () => {
  for (const moved of [396, 200, 0]) {
    test(`the stack fills the screen over the keyboard: ${moved}`, async ({
      page,
    }) => {
      await openPage(page);
      await page.getByRole('textbox', { name: 'Message' }).focus();

      await setPhone(page, 448, moved);

      expect(await edgesOf(page)).toEqual([0, 448]);
      await expect(page.getByText('Keyboard open 396')).toBeAttached();
      await expectFieldOverFooter(page);

      await setPhone(page, 844, 0);

      expect(await edgesOf(page)).toEqual([0, 844]);
    });
  }

  test('a field that is partly behind a sticky bar is scrolled just over it', async ({
    page,
  }) => {
    await openPage(page);
    const field = page.getByRole('textbox', { name: 'Message' });
    const footer = page.getByText('Footer', { exact: true });
    // Room under the field, so it can also be scrolled too far.
    await footer.evaluate((el) => {
      const room = document.createElement('div');
      room.style.cssText = 'flex: none; height: 800px';
      el.before(room);
    });
    await field.focus();
    await setPhone(page, 448, 396);
    await scrollFieldBehindFooter(page, 10);

    // The keyboard gets a bit higher.
    await setPhone(page, 447, 396);

    const { y, height } = (await field.boundingBox())!;
    expect((await footer.boundingBox())!.y - y - height).toBeLessThan(10);
    await expectFieldOverFooter(page);
  });

  // Each starts at its end, with `scrollTop` 0.
  for (const [name, css] of [
    ['column-reverse', 'display: flex; flex-direction: column-reverse'],
    ['wrap-reverse', 'display: flex; flex-flow: row wrap-reverse'],
    ['flipped', 'transform: scaleY(-1)'],
  ]) {
    test(`a ${name} chat scrolls to older messages`, async ({ page }) => {
      await openPage(page);
      await page.getByRole('textbox', { name: 'Message' }).focus();
      const chat = await addChat(page, css);
      await setPhone(page, 448, 396);
      const scrollTop = () => chat.evaluate((el) => Math.abs(el.scrollTop));
      expect(await scrollTop()).toBe(0);

      await dragDown(page);

      await expect.poll(scrollTop).toBeGreaterThan(80);
    });
  }

  test('the page is held when a chat is at its top', async ({ page }) => {
    await openPage(page);
    await page.getByRole('textbox', { name: 'Message' }).focus();
    const chat = await addChat(page);
    await setPhone(page, 448, 396);
    await scrollChatToTop(chat);
    await countHeldMoves(page);

    await dragDown(page);

    expect(await page.evaluate(() => window.heldMoves)).toBeGreaterThan(0);
  });

  test('a list in a closed web component scrolls', async ({ page }) => {
    await openPage(page);
    await page.getByRole('textbox', { name: 'Message' }).focus();
    const chat = await addChat(page, 'display: block');
    await chat.evaluate((el) => {
      const host = document.createElement('message-list');
      host.style.cssText = 'display: block; height: 300px';
      const list = document.createElement('div');
      list.style.cssText = 'height: 300px; overflow-y: auto';
      list.innerHTML = '<div style="height: 1000px">Messages</div>';
      host.attachShadow({ mode: 'closed' }).append(list);
      el.replaceChildren(host);
      list.scrollTop = 350;
      // Nothing else can read it.
      list.addEventListener('scroll', () => {
        el.dataset.scrolled = String(list.scrollTop);
      });
    });
    await setPhone(page, 448, 396);

    await dragDown(page);

    await expect
      .poll(async () => Number(await chat.getAttribute('data-scrolled')))
      .toBeGreaterThan(0);
    expect(Number(await chat.getAttribute('data-scrolled'))).toBeLessThan(270);
  });

  test('two fingers can zoom when one of them is outside of the stack', async ({
    page,
  }) => {
    await openPage(page);
    await page.getByRole('textbox', { name: 'Message' }).focus();
    const chat = await addChat(page);
    await setPhone(page, 448, 396);
    // At its top, so a finger down is one that holds the page.
    await scrollChatToTop(chat);
    await page.evaluate(() => {
      const overlay = document.body.appendChild(document.createElement('div'));
      // From the top of what the user sees, to 200 down.
      overlay.style.cssText =
        'position: fixed; z-index: 10; top: 396px; left: 0; width: 100%; height: 200px';
    });
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      ys: number[],
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: ys.map((y, id) => ({ x: 200, y, id })),
      });

    await touch('touchStart', [250]);
    await touch('touchStart', [250, 180]);
    for (let by = 10; by <= 120; by += 10) {
      await touch('touchMove', [250 + by, 180 - by]);
    }
    await touch('touchEnd', []);

    await expect
      .poll(() => page.evaluate(() => window.visualViewport!.scale))
      .toBeGreaterThan(1.5);
  });
});

declare global {
  interface Window {
    heldMoves?: number;
  }
}

/** Counts the moves of a finger that the page stops. */
const countHeldMoves = (page: Page) =>
  page.evaluate(() => {
    window.heldMoves = 0;
    window.addEventListener(
      'touchmove',
      (event) => {
        window.heldMoves! += event.defaultPrevented ? 1 : 0;
      },
      { passive: true },
    );
  });

/** A chat over the page, that starts at its end. Only the chat scrolls. */
async function addChat(
  page: Page,
  css = 'display: flex; flex-direction: column-reverse',
) {
  await top(page)
    .locator(':scope > [tabindex]')
    .evaluate((view, style) => {
      const chat = document.createElement('div');
      chat.dataset.testid = 'chat';
      chat.style.cssText = `position: sticky; z-index: 9; bottom: 100px; flex: none; height: 300px; overflow-y: auto; background: white; ${style}`;
      const messages = document.createElement('div');
      messages.style.cssText = 'flex: none; width: 100%; height: 1000px';
      messages.textContent = 'Messages';
      chat.append(messages);
      view.append(chat);
      (view as HTMLElement).style.overflow = 'hidden';
    }, css);
  return page.getByTestId('chat');
}

async function scrollChatToTop(chat: Locator) {
  await chat.evaluate((el) => el.scrollTo(0, -el.scrollHeight));

  await expect.poll(() => chat.evaluate((el) => el.scrollTop)).toBe(-700);
}

/** Over the chat. */
async function dragDown(page: Page) {
  const touch = await finger(page);
  await touch.down(200, 150);
  await touch.move(0, 150);
  await touch.up();
}

test('a field that is partly behind a sticky bar is scrolled over it', async ({
  page,
}) => {
  await openPage(page);
  const field = page.getByRole('textbox', { name: 'Message' });
  const footer = page.getByText('Footer', { exact: true });
  await field.focus();
  await setVisualViewport(page, 500);

  // The user scrolls, and then the keyboard gets a bit higher.
  const end = (box: { y: number; height: number } | null) =>
    box!.y + box!.height;
  const overlap = 10;
  await scrollFieldBehindFooter(page, overlap);

  await setVisualViewport(page, 499);

  expect(end(await field.boundingBox())).toBeLessThanOrEqual(
    (await footer.boundingBox())!.y,
  );
  await page.touchscreen.tap(...(await middleOf(field)));
  await expect(field).toBeFocused();

  // The same when the user goes to the field with the keyboard open.
  await field.blur();
  await top(page)
    .locator(':scope > [tabindex]')
    .evaluate((el, y) => el.scrollBy(0, y), -overlap);
  await field.evaluate((el) => el.focus({ preventScroll: true }));

  expect(end(await field.boundingBox())).toBeLessThanOrEqual(
    (await footer.boundingBox())!.y,
  );
});

test('a stack that is held at the bottom stays over the keyboard', async ({
  page,
}) => {
  await openPage(page);
  await stack(page).evaluate((el) => {
    Object.assign(el.style, { position: 'fixed', bottom: '0', width: '100%' });
  });

  await setVisualViewport(page, 500);
  expect(await edgesOf(page)).toEqual([0, 500]);

  await setVisualViewport(page, 500);
  expect(await edgesOf(page)).toEqual([0, 500]);

  await setVisualViewport(page, 450, 120);
  expect(await edgesOf(page)).toEqual([120, 570]);

  await setVisualViewport(page, 844);
  expect(await edgesOf(page)).toEqual([0, 844]);
});

test('the stack stays over the keyboard when its element changes', async ({
  page,
}) => {
  await openPage(page);
  await setVisualViewport(page, 500);
  await setUp(page, 'Wrap the pages');
  await expect(stack(page).locator('[data-wrap]')).toHaveCount(2);

  expect(await edgesOf(page)).toEqual([0, 500]);

  await setVisualViewport(page, 450);

  expect(await edgesOf(page)).toEqual([0, 450]);
});
