import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari colors the area behind the notch, and its toolbar, from a fixed
// element at that edge of the screen: it hit-tests the middle of the edge
// 4px in, ignoring pointer-events and inert. It does not take a see-through backdrop,
// so while a popup dims the page, two bars that paint nothing give it the
// dimmed colors (src/safariBars.ts). Only WebKit gets the bars.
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

    const { steps, end } = await page.evaluate(async () => {
      const top = document.querySelector('[data-safari-dim="top"]')!;
      const sheet = document.querySelector('[role="dialog"]:not([hidden])')!;
      const backdrop = document.querySelector<HTMLElement>(
        `[data-backdrop="${sheet.id}"]`,
      )!;
      let moves = 0;
      new MutationObserver((records) => {
        moves += records.filter((record) =>
          [...record.addedNodes].includes(top),
        ).length;
      }).observe(top.parentElement!, { childList: true });
      const frame = () =>
        new Promise((resolve) => {
          requestAnimationFrame(resolve);
        });

      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      while (backdrop.getAnimations().length === 0) {
        await frame();
      }

      // The slide is held at known times, so a slow machine sees the same.
      const animations = [backdrop, sheet].flatMap((element) =>
        element.getAnimations(),
      );
      for (const animation of animations) {
        animation.pause();
      }
      const held = [];
      for (const time of [20, 60, 120, 499]) {
        for (const animation of animations) {
          animation.currentTime = time;
        }
        await frame();
        await frame();
        // The blue of the header, 0 to 1.
        const color = getComputedStyle(top).backgroundColor;
        held.push({ blue: Number(color.match(/[\d.]+/g)![2]), moves });
      }

      // Safari looks again when the bars go. The backdrop must be gone too,
      // or Safari does not find the header.
      for (const animation of animations) {
        animation.play();
      }
      while (top.isConnected) {
        await frame();
      }
      return { steps: held, end: getComputedStyle(backdrop).display };
    });

    for (const [index, step] of steps.entries()) {
      if (index > 0) {
        expect(step.blue).toBeGreaterThan(steps[index - 1].blue);
        // Put back for each new color, so Safari looks again.
        expect(step.moves).toBeGreaterThan(steps[index - 1].moves);
      }
    }
    // From the dimmed header to the header.
    expect(steps[0].blue).toBeLessThan(0.45);
    expect(steps.at(-1)!.blue).toBeCloseTo(128 / 255, 2);
    expect(end).toBe('none');
  });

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
});
