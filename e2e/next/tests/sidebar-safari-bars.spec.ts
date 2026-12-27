import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari 26 colors its bars at the top and bottom of the screen from a
// fixed element at that edge: it hit-tests the middle of the edge 4px in,
// ignoring pointer-events. While the phone menu is open, two bars that
// paint nothing give it the colors: the menu at the top, the dimmed page at
// the bottom. Safari looks again only when a fixed element is added or
// removed, so the bars use display, and the top one is put back in its
// place each time the colors change as the menu slides. Only WebKit gets
// the bars.
test.use({ viewport: { width: 390, height: 844 } });

const bars = (page: Page) => page.locator('div[data-safari-bar]');

const display = (page: Page) =>
  bars(page).evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).display),
  );

async function load(page: Page) {
  await page.goto('/responsive');
  await waitForHydration(page);

  await expect(bars(page)).toHaveCount(2);
  expect(await display(page)).toEqual(['none', 'none']);
}

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).first().click();

  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
}

// Waits until the menu has slid in, and the bars have its color. The progress
// is rounded, so it is 100% a little before the end. A menu that closes then
// has a shorter way back, and CSS makes its transition shorter too.
const waitForOpened = (page: Page) =>
  expect
    .poll(() =>
      bars(page)
        .first()
        .evaluate((bar) => ({
          progress: bar.style.getPropertyValue('--safari-bar-progress'),
          animations: [
            ...document.querySelectorAll('aside, div[data-open]'),
          ].flatMap((element) => element.getAnimations()).length,
        })),
    )
    .toEqual({ progress: '100%', animations: 0 });

// The computed value of a CSS color, to compare with.
const reference = (page: Page, color: string) =>
  page.evaluate((value) => {
    const element = document.createElement('div');
    // Through color-mix(), so it is in the same form as the bars.
    element.style.backgroundColor = `color-mix(in srgb, ${value}, ${value})`;
    document.querySelector('[data-safari-bar]')!.parentElement!.append(element);
    const computed = getComputedStyle(element).backgroundColor;
    element.remove();
    return computed;
  }, color);

// Safari can render an app without server HTML before its CSS has loaded. The
// menu without styles is open, and must not slide away over the page and the
// header, where Safari looks for the notch color. The spinner for pull to
// refresh must not fade out either. Next.js waits for the CSS, so this takes
// the CSS away and puts it back.
test('the closed phone menu and the spinner do not move when the CSS comes late', async ({
  page,
}) => {
  await load(page);

  const result = await page.evaluate(() => {
    // The overlay, the menu and the spinner.
    const elements = [
      ...document.querySelectorAll(
        'div[data-open], aside, main > [aria-hidden]',
      ),
    ];
    const readWithCss = (on: boolean) => {
      for (const sheet of document.styleSheets) {
        sheet.disabled = !on;
      }
      return elements.map((element) => getComputedStyle(element).position);
    };

    return {
      before: readWithCss(false),
      after: readWithCss(true),
      transitions: elements.flatMap((element) =>
        element
          .getAnimations()
          .map((animation) => (animation as CSSTransition).transitionProperty),
      ),
    };
  });

  expect(result).toEqual({
    before: ['static', 'static', 'static'],
    after: ['fixed', 'fixed', 'absolute'],
    transitions: [],
  });
});

test('the phone menu slides when the user opens it', async ({ page }) => {
  await load(page);
  await page.evaluate(() => {
    const moved: string[] = [];
    Object.assign(window, { moved });
    document.addEventListener('transitionrun', (event) => {
      const element = event.target as Element;
      if (element.matches('aside, div[data-open]')) {
        moved.push(`${element.tagName} ${event.propertyName}`);
      }
    });
  });
  const moved = () =>
    page.evaluate(() => (window as unknown as { moved: string[] }).moved);

  await openMenu(page);

  await expect.poll(moved).toContain('ASIDE transform');
  await expect.poll(moved).toContain('DIV opacity');
});

test('other browsers leave the bars for iOS Safari alone', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit uses the bars');

  await load(page);
  await page.evaluate(() => {
    const top = document.querySelector('[data-safari-bar]')!;
    let moves = 0;
    new MutationObserver((records) => {
      moves += records.filter((record) =>
        [...record.addedNodes].includes(top),
      ).length;
    }).observe(top.parentElement!, { childList: true });
    Object.assign(window, { moves: () => moves });
  });
  const state = () =>
    bars(page).evaluateAll((elements) => ({
      display: elements.map((element) => getComputedStyle(element).display),
      style: elements.map((element) => element.getAttribute('style')),
      moves: (window as unknown as { moves: () => number }).moves(),
    }));
  const untouched = {
    display: ['none', 'none'],
    style: [null, null],
    moves: 0,
  };

  await openMenu(page);
  // The menu has slid in.
  await page.waitForTimeout(500);

  expect(await state()).toEqual(untouched);

  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden();

  await page.waitForTimeout(500);

  expect(await state()).toEqual(untouched);
});

test.describe('in WebKit', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Only WebKit');

  test('the open phone menu has bars for iOS Safari at the screen edges', async ({
    page,
  }) => {
    await load(page);
    await openMenu(page);

    await expect.poll(() => display(page)).toEqual(['block', 'block']);

    const [top, bottom] = await bars(page).evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          // The background is clipped to the content box, so it paints
          // nothing when that is empty.
          backgroundClip: style.backgroundClip,
          contentHeight:
            rect.height -
            parseFloat(style.paddingTop) -
            parseFloat(style.paddingBottom),
        };
      }),
    );

    // Full width, over the point 4px in, and taller than 10px.
    expect(top).toEqual({
      top: -8,
      bottom: 16,
      width: 390,
      backgroundClip: 'content-box',
      contentHeight: 0,
    });
    expect(bottom).toEqual({
      top: 844 - 16,
      bottom: 844 + 8,
      width: 390,
      backgroundClip: 'content-box',
      contentHeight: 0,
    });

    // Safari takes the element on top at those points, so the bars must be
    // over the menu and the overlay there. Safari ignores pointer-events,
    // elementFromPoint does not.
    const onTop = await bars(page).evaluateAll((elements) => {
      for (const element of elements as HTMLElement[]) {
        element.style.pointerEvents = 'auto';
      }
      const x = innerWidth / 2;
      const found = [
        document.elementFromPoint(x, 4),
        document.elementFromPoint(x, 8),
        document.elementFromPoint(x, innerHeight - 4),
        document.elementFromPoint(x, innerHeight - 8),
      ].map((element) => (elements as Element[]).indexOf(element!));

      for (const element of elements as HTMLElement[]) {
        element.style.pointerEvents = '';
      }
      return found;
    });

    expect(onTop).toEqual([0, 0, 1, 1]);

    // Opened: the menu behind the notch, the dimmed page behind the toolbar.
    await expect
      .poll(() =>
        bars(page).evaluateAll((elements) =>
          elements.map((element) => getComputedStyle(element).backgroundColor),
        ),
      )
      .toEqual([
        await reference(page, 'var(--sidebar-background)'),
        await reference(
          page,
          'color-mix(in srgb, var(--colors-surface), black 50%)',
        ),
      ]);
  });

  test('the bars for iOS Safari change with the menu as it slides out', async ({
    page,
  }) => {
    await load(page);
    // A header in another color than the page, so Safari must find it again
    // when the bars go.
    await bars(page)
      .first()
      .evaluate((bar) => {
        const header = bar.parentElement!.firstElementChild!.firstElementChild;
        (header as HTMLElement).style.backgroundColor = 'rgb(0, 0, 128)';
      });
    await openMenu(page);
    await waitForOpened(page);

    const { steps, end } = await page.evaluate(async () => {
      const [top, bottom] =
        document.querySelectorAll<HTMLElement>('[data-safari-bar]');
      const sidebar = document.querySelector('aside')!;
      const overlay = sidebar.parentElement!.querySelector<HTMLElement>(
        ':scope > div[data-open]',
      )!;
      const headerSlot = top.parentElement!.firstElementChild!;
      let moves = 0;
      new MutationObserver((records) => {
        moves += records.filter((record) =>
          [...record.addedNodes].includes(top),
        ).length;
      }).observe(top.parentElement!, { childList: true });
      const frames = (count: number) =>
        new Promise<void>((resolve) => {
          const frame = () =>
            --count ? requestAnimationFrame(frame) : resolve();
          requestAnimationFrame(frame);
        });

      const read = () => ({
        progress: top.style.getPropertyValue('--safari-bar-progress'),
        display: [top, bottom].map((bar) => getComputedStyle(bar).display),
        moves,
      });

      const closed = new Promise<void>((resolve) => {
        new MutationObserver((_, observer) => {
          if (overlay.getAttribute('data-open') === 'false') {
            observer.disconnect();
            resolve();
          }
        }).observe(overlay, { attributeFilter: ['data-open'] });
      });
      sidebar.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      await closed;

      // The slide is held at known times, so a slow machine sees the same.
      const animations = [overlay, sidebar].flatMap((element) =>
        element.getAnimations(),
      );

      for (const animation of animations) {
        animation.pause();
      }
      const held = [];

      for (const time of [20, 40, 70, 110, 299]) {
        for (const animation of animations) {
          animation.currentTime = time;
        }
        await frames(2);
        held.push(read());
      }

      // The first frame the bars are gone: Safari looks at the top edge, and
      // must find the header there, not the overlay.
      for (const animation of animations) {
        animation.play();
      }
      const gone = await new Promise<{ progress: string; atTop: boolean }>(
        (resolve) => {
          const frame = () => {
            if (getComputedStyle(top).display !== 'none') {
              requestAnimationFrame(frame);
              return;
            }
            const hit = document.elementFromPoint(innerWidth / 2, 4);
            resolve({
              progress: read().progress,
              atTop: !!hit && headerSlot.contains(hit),
            });
          };
          frame();
        },
      );
      return { steps: held, end: gone };
    });

    // Steps down while the menu slides out, and shown until the end, also
    // when the overlay has faded out but is not hidden yet. The top bar is
    // put back for each new color, so Safari looks again.
    expect(parseFloat(steps[0].progress)).toBeLessThan(100);

    // Near the end the overlay has faded out, but still covers the header.
    const faded = steps.pop()!;

    expect(faded.progress).toBe('0%');
    expect(faded.display).toEqual(['block', 'block']);

    for (const [index, step] of steps.entries()) {
      expect(step.display, step.progress).toEqual(['block', 'block']);

      if (index > 0) {
        expect(parseFloat(step.progress)).toBeLessThan(
          parseFloat(steps[index - 1].progress),
        );
        expect(step.moves).toBeGreaterThan(steps[index - 1].moves);
      }
    }

    expect(end).toEqual({ progress: '0%', atTop: true });
  });

  test('the bars for iOS Safari stay while a swiped menu slides out', async ({
    page,
  }) => {
    await load(page);
    await bars(page)
      .first()
      .evaluate((bar) => {
        const header = bar.parentElement!.firstElementChild!.firstElementChild;
        (header as HTMLElement).style.backgroundColor = 'rgb(0, 0, 128)';
      });
    await openMenu(page);

    await expect
      .poll(() =>
        bars(page)
          .first()
          .evaluate((bar) =>
            bar.style.getPropertyValue('--safari-bar-progress'),
          ),
      )
      .toBe('100%');

    // Dragged 110px to the left, past the point where it closes.
    await page.mouse.move(200, 400);
    await page.mouse.down();
    for (const x of [180, 150, 120, 90]) {
      await page.mouse.move(x, 400);
    }
    await page.mouse.up();

    const { held, end } = await page.evaluate(async () => {
      const [top, bottom] =
        document.querySelectorAll<HTMLElement>('[data-safari-bar]');
      const sidebar = document.querySelector('aside')!;
      const overlay = sidebar.parentElement!.querySelector<HTMLElement>(
        ':scope > div[data-open]',
      )!;
      const headerSlot = top.parentElement!.firstElementChild!;
      const frames = (count: number) =>
        new Promise<void>((resolve) => {
          const frame = () =>
            --count ? requestAnimationFrame(frame) : resolve();
          requestAnimationFrame(frame);
        });

      // The release is held part of the way, so a slow machine sees the
      // same.
      const animations = [overlay, sidebar].flatMap((element) =>
        element.getAnimations(),
      );

      for (const animation of animations) {
        animation.pause();
        const duration = Number(animation.effect!.getTiming().duration);
        animation.currentTime = duration * 0.1;
      }
      await frames(2);
      const middle = {
        animations: animations.length,
        progress: parseFloat(
          top.style.getPropertyValue('--safari-bar-progress'),
        ),
        display: [top, bottom].map((bar) => getComputedStyle(bar).display),
        overlay: getComputedStyle(overlay).visibility,
        menu: getComputedStyle(sidebar).visibility,
      };

      for (const animation of animations) {
        animation.play();
      }
      const gone = await new Promise<boolean>((resolve) => {
        const frame = () => {
          if (getComputedStyle(top).display !== 'none') {
            requestAnimationFrame(frame);
            return;
          }
          const hit = document.elementFromPoint(innerWidth / 2, 4);
          resolve(!!hit && headerSlot.contains(hit));
        };
        frame();
      });
      return { held: middle, end: gone };
    });

    // The menu and the overlay are still seen as they slide and fade out,
    // and the bars change with them.
    expect(held.animations).toBeGreaterThan(0);
    expect(held).toMatchObject({
      display: ['block', 'block'],
      overlay: 'visible',
      menu: 'visible',
    });
    expect(held.progress).toBeGreaterThan(0);
    expect(held.progress).toBeLessThan(100);
    // Gone when the header is at the top edge again.
    expect(end).toBe(true);
  });

  test('the top bar for iOS Safari starts with the background of the header', async ({
    page,
  }) => {
    await load(page);
    // A header with its own background, on a white page. Safari blends a
    // see-through one with the page.
    for (const [background, base] of [
      ['rgb(0, 0, 128)', 'rgb(0, 0, 128)'],
      [
        'rgba(0, 0, 128, 0.5)',
        'color-mix(in srgb, rgb(0 0 128) 50%, var(--colors-surface))',
      ],
      // Computed as `color(srgb … / 0.9)`, made solid.
      ['color-mix(in srgb, rgb(0, 0, 128) 90%, transparent)', 'rgb(0, 0, 128)'],
    ]) {
      await bars(page)
        .first()
        .evaluate((bar, color) => {
          const header =
            bar.parentElement!.firstElementChild!.firstElementChild;
          (header as HTMLElement).style.backgroundColor = color;
        }, background);
      await openMenu(page);

      await expect.poll(() => display(page)).toEqual(['block', 'block']);

      // Where the menu starts to slide in.
      const start = await bars(page)
        .first()
        .evaluate((bar) => {
          const element = bar.cloneNode() as HTMLElement;
          element.style.setProperty('--safari-bar-progress', '0%');
          bar.after(element);
          const color = getComputedStyle(element).backgroundColor;
          element.remove();
          return color;
        });

      expect(start, background).toEqual(await reference(page, base));

      await page.keyboard.press('Escape');

      await expect.poll(() => display(page)).toEqual(['none', 'none']);
    }
  });
});
