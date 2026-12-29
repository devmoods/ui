import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari colors the area behind the notch, and its toolbar, from a fixed
// element at that edge of the screen: it hit-tests the middle of the edge
// 4px in, ignoring pointer-events and inert. It does not take a see-through
// backdrop, so while a popup dims the page, two bars that paint nothing give
// it the dimmed colors (src/safariBars.ts). Only WebKit gets the bars.
test.use({ viewport: { width: 390, height: 844 } });

const HEADER = 'rgb(0, 0, 128)';
const POPUP = 'rgb(0, 128, 0)';
const PAGE = 'rgb(255, 255, 255)';
const dimmed = (color: string, dim = 40) =>
  `color-mix(in srgb, rgb(0, 0, 0) ${dim}%, ${color})`;

const bars = (page: Page) => page.locator('[data-safari-dim]');

const open = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();

// What Safari finds at the top and bottom edge: the first fixed or sticky
// element from the hit, as [red, green, blue], or null for the page.
const edges = (page: Page) =>
  page.evaluate(() => {
    const dimBars = document.querySelectorAll<HTMLElement>('[data-safari-dim]');
    // A popup on top of a popup makes them inert.
    const inert = [...dimBars].map((bar) => bar.inert);

    for (const bar of dimBars) {
      bar.style.pointerEvents = 'auto';
      bar.inert = false;
    }

    const context = document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true })!;
    const found = [4, innerHeight - 4].map((y) => {
      let element = document.elementFromPoint(innerWidth / 2, y);

      while (
        element &&
        !['fixed', 'sticky'].includes(getComputedStyle(element).position)
      ) {
        element = element.parentElement;
      }
      if (!element) {
        return null;
      }
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(element).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    });

    for (const [index, bar] of dimBars.entries()) {
      bar.style.pointerEvents = 'none';
      bar.inert = inert[index];
    }
    return found;
  });

const toRgb = (page: Page, color: string) =>
  page.evaluate((value) => {
    const element = document.createElement('div');
    element.style.backgroundColor = value;
    document.body.append(element);
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = getComputedStyle(element).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    element.remove();
    return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, color);

async function expectEdges(page: Page, top: string, bottom: string) {
  const expected = [await toRgb(page, top), await toRgb(page, bottom)];

  await expect.poll(() => edges(page)).toEqual(expected);
}

// Popups have a header too.
const pageHeader = (page: Page) => page.locator('main > header');

const openDialog = (page: Page) => page.locator('[role="dialog"]:visible');

// The popup has slid in, and the bars have stopped looking for changes. They
// do that after 10 frames, so this wait is longer than needed.
async function settle(page: Page) {
  await openDialog(page).evaluate(async (dialog) => {
    const backdrop = document.querySelector(`[data-backdrop="${dialog.id}"]`)!;
    await Promise.all(
      [dialog, backdrop]
        .flatMap((element) => element.getAnimations())
        .map((animation) => animation.finished),
    );
  });
  await page.waitForTimeout(500);
}

// Closes the open sheet, and holds its backdrop at these parts of the fade.
// Gives the colors of the bars at each, how often they were put back, and how
// the backdrop is hidden when the bars go.
async function closeInSteps(page: Page, parts: number[]) {
  return openDialog(page).evaluate(async (sheet, fractions) => {
    const DURATION = 2000;
    const top = document.querySelector('[data-safari-dim="top"]')!;
    const bottom = document.querySelector('[data-safari-dim="bottom"]')!;
    const backdrop = document.querySelector<HTMLElement>(
      `[data-backdrop="${sheet.id}"]`,
    )!;

    // The colors can match before the sheet is all the way in.
    await Promise.all(
      [sheet, backdrop]
        .flatMap((element) => element.getAnimations())
        .map((animation) => animation.finished),
    );

    // Ariakit hides the sheet after the time of the transition, also while
    // it is held. This is long enough for a slow machine.
    for (const element of [sheet as HTMLElement, backdrop]) {
      element.style.transitionDuration = `${DURATION}ms`;
    }

    // Safari looks again each time the bars are put back.
    let moves = 0;
    let onMove = () => {};
    let onRemove: (display: string) => void = () => {};
    new MutationObserver((records) => {
      moves += records.filter((record) =>
        [...record.addedNodes].includes(top),
      ).length;
      if (top.isConnected) {
        onMove();
      } else {
        onRemove(getComputedStyle(backdrop).display);
      }
    }).observe(top.parentElement!, { childList: true });

    // Hold the fade out from its start.
    const fade = new Promise<Animation>((resolve) => {
      backdrop.addEventListener('transitionrun', () => {
        const animation = backdrop.getAnimations()[0];
        animation.pause();
        resolve(animation);
      });
    });
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    const animation = await fade;

    const steps = [];

    for (const fraction of fractions) {
      const moved = new Promise<void>((resolve) => {
        onMove = resolve;
      });
      animation.currentTime = fraction * DURATION;
      await moved;

      steps.push({
        opacity: Number(getComputedStyle(backdrop).opacity),
        top: getComputedStyle(top).backgroundColor,
        bottom: getComputedStyle(bottom).backgroundColor,
        moves,
      });
    }

    const removed = new Promise<string>((resolve) => {
      onRemove = resolve;
    });
    animation.play();

    return { steps, display: await removed };
  }, parts);
}

// Safari finds the header again, and the page at the bottom.
async function expectNoBars(page: Page) {
  await expect(bars(page)).toHaveCount(0);
  expect(await edges(page)).toEqual([await toRgb(page, HEADER), null]);
}

test('other browsers get no bars for iOS Safari', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit uses the bars');

  await page.goto('/popup-bars');
  await waitForHydration(page);
  await page.evaluate(() => {
    let added = 0;
    new MutationObserver((records) => {
      added += records
        .flatMap((record) => [...record.addedNodes])
        .filter(
          (node) =>
            node instanceof Element && node.matches('[data-safari-dim]'),
        ).length;
    }).observe(document.body, { childList: true, subtree: true });
    Object.assign(window, { added: () => added });
  });

  await open(page, 'Sheet');

  await expect(page.getByRole('dialog', { name: 'Sheet' })).toBeVisible();

  // The sheet has slid in.
  await page.waitForTimeout(700);

  expect(
    await page.evaluate(() =>
      (window as unknown as { added: () => number }).added(),
    ),
  ).toBe(0);
});

test.describe('in WebKit', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Only WebKit');

  test.beforeEach(async ({ page }) => {
    await page.goto('/popup-bars');
    await waitForHydration(page);
    await expectNoBars(page);
  });

  for (const { name, top, bottom } of [
    // Safari shows one color for the whole edge: the sheet at the bottom.
    { name: 'Sheet', top: dimmed(HEADER), bottom: POPUP },
    { name: 'Center', top: dimmed(HEADER), bottom: dimmed(PAGE) },
    // Like the sidebar menu: a drawer that covers most of a phone goes all
    // the way up.
    { name: 'Drawer', top: POPUP, bottom: dimmed(PAGE) },
    { name: 'Mounted', top: dimmed(HEADER), bottom: dimmed(PAGE) },
    // 4px from the top, so not at the edge.
    { name: 'Palette', top: dimmed(HEADER), bottom: dimmed(PAGE) },
    { name: 'Lightbox', top: dimmed(HEADER, 92), bottom: dimmed(PAGE, 92) },
  ]) {
    test(`${name}: iOS Safari dims behind the notch with the page`, async ({
      page,
    }) => {
      // The header stays at the top.
      await page.evaluate(() => window.scrollTo(0, 40));
      await open(page, name);

      await expectEdges(page, top, bottom);

      // They paint nothing: the background is clipped to an empty box.
      expect(
        await bars(page).evaluateAll((elements) =>
          elements.map((element) => {
            const style = getComputedStyle(element);
            const { width, height } = element.getBoundingClientRect();
            const padding =
              parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
            return [style.backgroundClip, width, height, height - padding];
          }),
        ),
      ).toEqual([
        ['content-box', 390, 24, 0],
        ['content-box', 390, 24, 0],
      ]);

      await page.keyboard.press('Escape');

      await expectNoBars(page);
    });
  }

  test('Picker: iOS Safari dims behind the notch with the page', async ({
    page,
  }) => {
    await page.getByRole('combobox', { name: 'City' }).click();

    await expectEdges(page, dimmed(HEADER), PAGE);

    await page.getByRole('option', { name: 'Bergen' }).click();

    await expectNoBars(page);
  });

  test('a popup on top of a popup dims behind the notch once more', async ({
    page,
  }) => {
    await open(page, 'Sheet');
    await expectEdges(page, dimmed(HEADER), POPUP);

    await open(page, 'Nested');
    await expectEdges(page, dimmed(dimmed(HEADER)), dimmed(POPUP));

    await page.keyboard.press('Escape');
    await expectEdges(page, dimmed(HEADER), POPUP);

    await page.keyboard.press('Escape');
    await expectNoBars(page);
  });

  test('a theme switch in a popup changes the color behind the notch', async ({
    page,
  }) => {
    await open(page, 'Center');
    await expectEdges(page, dimmed(HEADER), dimmed(PAGE));

    await page.evaluate(() => {
      document.querySelector('header')!.style.background = 'rgb(128, 0, 0)';
      document.documentElement.style.setProperty('--colors-surface', 'black');
    });

    await expectEdges(page, dimmed('rgb(128, 0, 0)'), 'rgb(0, 0, 0)');
  });

  test('the color behind the notch follows a sheet as it slides out', async ({
    page,
  }) => {
    await open(page, 'Sheet');
    await expectEdges(page, dimmed(HEADER), POPUP);

    const { steps, display } = await closeInSteps(page, [0.04, 0.12, 0.24, 1]);

    const blues = [];

    for (const step of steps) {
      blues.push((await toRgb(page, step.top))[2]);
    }

    // From the dimmed header to the header.
    expect(blues).toEqual([...blues].sort((a, b) => a - b));
    expect(new Set(blues).size).toBe(4);
    expect(blues[0]).toBeLessThan(115);
    expect(blues[3]).toBe(128);

    // Put back for each new color, so Safari looks again.
    expect(steps.map((step) => step.moves)).toEqual([1, 2, 3, 4]);

    // Safari looks again when the bars go. The backdrop must be gone too, or
    // Safari does not find the header.
    expect(display).toBe('none');

    await expectNoBars(page);
  });

  test('a see-through sheet shows the dimmed page behind the toolbar', async ({
    page,
  }) => {
    await open(page, 'Sheet');
    await openDialog(page).evaluate((sheet) => {
      sheet.style.backgroundColor = 'rgb(0 128 0 / 0.5)';
    });

    await expectEdges(
      page,
      dimmed(HEADER),
      `color-mix(in srgb, ${POPUP} 50%, ${dimmed(PAGE)})`,
    );

    const { steps } = await closeInSteps(page, [0.1]);

    // The sheet and the dimming fade to the page together.
    const { opacity, bottom } = steps[0];

    expect(opacity).toBeGreaterThan(0.1);
    expect(opacity).toBeLessThan(0.9);

    const dim = 255 * (1 - 0.4 * opacity);
    const [red, green] = await toRgb(page, bottom);

    expect(Math.abs(red - dim * (1 - 0.5 * opacity))).toBeLessThan(2);
    expect(
      Math.abs(green - (dim * (1 - 0.5 * opacity) + 128 * 0.5 * opacity)),
    ).toBeLessThan(2);
  });

  for (const { name, change } of [
    {
      name: 'a header that takes no clicks',
      change: (header: HTMLElement) => {
        header.style.pointerEvents = 'none';
      },
    },
    {
      // Safari takes the color from the pixels.
      name: 'a header of 8px',
      change: (header: HTMLElement) => {
        header.style.height = '8px';
        header.style.overflow = 'hidden';
      },
    },
    {
      name: 'a header with a logo in another color',
      change: (header: HTMLElement) => {
        const logo = document.createElement('div');
        logo.style.cssText =
          'width: 120px; height: 40px; margin: auto; background: red';
        header.prepend(logo);
      },
    },
  ]) {
    test(`${name} is dimmed behind the notch`, async ({ page }) => {
      await pageHeader(page).evaluate(change);

      await open(page, 'Center');

      await expectEdges(page, dimmed(HEADER), dimmed(PAGE));
    });
  }

  test('a footer that takes no clicks next to the screen is not found', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const footer = document.createElement('footer');
      footer.style.cssText =
        'position: fixed; inset: auto 0 0; height: 60px; background: red; pointer-events: none; transform: translateX(-100%)';
      document.querySelector('main')!.append(footer);
    });

    await open(page, 'Center');

    await expectEdges(page, dimmed(HEADER), dimmed(PAGE));
  });

  test('a gradient header that takes no clicks is left to Safari', async ({
    page,
  }) => {
    await pageHeader(page).evaluate((header) => {
      header.style.background = 'linear-gradient(red, blue)';
      header.style.pointerEvents = 'none';
    });

    await open(page, 'Center');

    await expect(bars(page)).toHaveCount(1);
    await expect(bars(page)).toHaveAttribute('data-safari-dim', 'bottom');
  });

  // Most pages have no fixed footer, so the search for one must be cheap.
  test('a popup reads few styles of a long page when it opens', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const list = document.createElement('div');
      list.innerHTML = '<div data-row><b>Row</b></div>'.repeat(20_000);
      document.querySelector('main')!.append(list);

      let reads = 0;
      const { getComputedStyle } = window;
      window.getComputedStyle = (element, pseudo) => {
        if (element.closest('[data-row]')) {
          reads += 1;
        }
        return getComputedStyle(element, pseudo);
      };
      Object.assign(window, {
        takeReads: () => {
          const count = reads;
          reads = 0;
          return count;
        },
      });
    });
    const takeReads = () =>
      page.evaluate(() =>
        (window as unknown as { takeReads: () => number }).takeReads(),
      );

    // The first time, and again.
    for (let i = 0; i < 2; i++) {
      await open(page, 'Center');
      await expectEdges(page, dimmed(HEADER), dimmed(PAGE));

      expect(await takeReads()).toBeLessThan(1000);

      await page.keyboard.press('Escape');
      await expectNoBars(page);
      await takeReads();
    }
  });

  test('a gradient at one edge does not stop the other edge', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const footer = document.createElement('footer');
      footer.style.cssText =
        'position: fixed; inset: auto 0 0; height: 60px; background: linear-gradient(red, blue)';
      document.querySelector('main')!.append(footer);
    });
    await open(page, 'Center');

    // Safari is left alone at the bottom.
    await expect(bars(page)).toHaveCount(1);
    await expect
      .poll(async () => (await edges(page))[0])
      .toEqual(await toRgb(page, dimmed(HEADER)));

    await page.keyboard.press('Escape');

    await expect(bars(page)).toHaveCount(0);

    // Now at the top, with a sheet at the bottom.
    await page.evaluate(() => {
      document.querySelector('footer')!.remove();
      document.querySelector('header')!.style.background =
        'linear-gradient(red, blue)';
    });
    await open(page, 'Sheet');

    await expect(bars(page)).toHaveCount(1);
    await expect
      .poll(async () => (await edges(page))[1])
      .toEqual(await toRgb(page, POPUP));
  });

  test('the bars follow a header that changes under an open popup', async ({
    page,
  }) => {
    await open(page, 'Center');
    await expectEdges(page, dimmed(HEADER), dimmed(PAGE));

    await settle(page);
    await pageHeader(page).evaluate((header) => {
      header.style.background = 'rgb(128, 0, 0)';
    });

    await expectEdges(page, dimmed('rgb(128, 0, 0)'), dimmed(PAGE));

    // Hidden, but still as tall.
    await settle(page);
    await pageHeader(page).evaluate((header) => {
      header.style.visibility = 'hidden';
    });

    await expectEdges(page, dimmed(PAGE), dimmed(PAGE));

    await settle(page);
    await pageHeader(page).evaluate((header) => {
      header.style.visibility = '';
    });

    await expectEdges(page, dimmed('rgb(128, 0, 0)'), dimmed(PAGE));

    await settle(page);
    await pageHeader(page).evaluate((header) => {
      header.style.transition = 'transform 400ms';
      header.style.transform = 'translateY(-100%)';
    });

    await expectEdges(page, dimmed(PAGE), dimmed(PAGE));
  });

  test('the bars follow a header that is replaced under an open sheet', async ({
    page,
  }) => {
    await open(page, 'Sheet');
    await expectEdges(page, dimmed(HEADER), POPUP);

    await settle(page);
    await pageHeader(page).evaluate((header) => {
      const next = document.createElement('header');
      next.style.cssText =
        'position: fixed; inset: 0 0 auto; height: 60px; background: red';
      header.replaceWith(next);
    });

    await expectEdges(page, dimmed('rgb(255, 0, 0)'), POPUP);

    await settle(page);
    await pageHeader(page).evaluate((header) => header.remove());

    await expectEdges(page, dimmed(PAGE), POPUP);
  });

  // Ariakit makes `body` fixed on an iPhone, and moves it up by the scroll.
  // Playwright has the platform and the touch points of a Mac.
  for (const position of ['fixed', 'sticky']) {
    test(`a ${position} header keeps its color when the page is locked on iOS`, async ({
      page,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperties(Navigator.prototype, {
          platform: { get: () => 'iPhone' },
          maxTouchPoints: { get: () => 5 },
        });
      });
      await page.reload();
      await waitForHydration(page);
      await pageHeader(page).evaluate((header, value) => {
        header.style.position = value;
        window.scrollTo(0, 300);
      }, position);

      // A real click would scroll the button into view first.
      await page
        .getByRole('button', { name: 'Sheet', exact: true })
        .dispatchEvent('click');

      await expectEdges(page, dimmed(HEADER), POPUP);

      // Locked, and still right when the page has stopped changing.
      await settle(page);

      expect(
        await page.evaluate(() => {
          const { position: lock, top } = document.body.style;
          return { lock, top };
        }),
      ).toEqual({ lock: 'fixed', top: '-300px' });

      await expectEdges(page, dimmed(HEADER), POPUP);

      await page.keyboard.press('Escape');

      await expectNoBars(page);

      expect(await page.evaluate(() => window.scrollY)).toBe(300);
    });
  }

  // The toolbar and the notch have one color for the whole width.
  for (const { name, wide, narrow } of [
    {
      name: 'Sheet',
      wide: [dimmed(HEADER), POPUP],
      narrow: [dimmed(HEADER), dimmed(PAGE)],
    },
    {
      name: 'Drawer',
      wide: [POPUP, dimmed(PAGE)],
      narrow: [dimmed(HEADER), dimmed(PAGE)],
    },
  ]) {
    test(`${name}: the bars follow a change of the screen width`, async ({
      page,
    }) => {
      await open(page, name);
      await expectEdges(page, wide[0], wide[1]);

      await settle(page);
      await page.setViewportSize({ width: 768, height: 844 });

      await expectEdges(page, narrow[0], narrow[1]);

      await settle(page);
      await page.setViewportSize({ width: 390, height: 844 });

      await expectEdges(page, wide[0], wide[1]);
    });
  }

  test('a modal opened from the sidebar menu dims the menu color', async ({
    page,
  }) => {
    await page.goto('/mobile-menu');
    await waitForHydration(page);

    await page.getByRole('button', { name: 'Menu' }).first().click();

    const menu = page.locator('[data-safari-bar="top"]');

    await expect
      .poll(() =>
        menu.evaluate((bar) =>
          bar.style.getPropertyValue('--safari-bar-progress'),
        ),
      )
      .toBe('100%');

    const menuColor = await menu.evaluate(
      (bar) => getComputedStyle(bar).backgroundColor,
    );

    await open(page, 'Settings');

    await expect
      .poll(async () => (await edges(page))[0])
      .toEqual(await toRgb(page, dimmed(menuColor)));

    // Safari finds the bar of the menu again.
    await page.keyboard.press('Escape');

    await expect(bars(page)).toHaveCount(0);
    await expect(menu).toHaveAttribute('data-visible');
  });

  test('a modal in a native <dialog> has the bars in the top layer', async ({
    page,
  }) => {
    await page.goto('/top-layer');
    await waitForHydration(page);

    await page.getByRole('button', { name: 'Open dialog' }).click();
    await open(page, 'Delete in dialog');

    await expectEdges(page, dimmed(PAGE), dimmed(PAGE));

    expect(
      await bars(page).evaluateAll((elements) =>
        elements.every((element) => element.closest('dialog')),
      ),
    ).toBe(true);
  });

  test('a sheet in the native <dialog> of a web component gives its color', async ({
    page,
  }) => {
    const expectColors = async (top: string, bottom: string) => {
      const expected = [await toRgb(page, top), await toRgb(page, bottom)];

      await expect
        .poll(async () => {
          const colors = await bars(page).evaluateAll((elements) =>
            elements.map((bar) => getComputedStyle(bar).backgroundColor),
          );
          return Promise.all(colors.map((color) => toRgb(page, color)));
        })
        .toEqual(expected);
    };

    await open(page, 'Web component');
    await open(page, 'Shadow sheet');

    // The hit test does not find the header behind a native modal dialog.
    await expectColors(dimmed(HEADER), POPUP);

    await page
      .getByRole('dialog', { name: 'Shadow sheet' })
      .evaluate((sheet) => {
        sheet.style.backgroundColor = 'rgb(128, 0, 0)';
      });

    await expectColors(dimmed(HEADER), 'rgb(128, 0, 0)');

    await page.keyboard.press('Escape');

    await expect(bars(page)).toHaveCount(0);
  });
});
