import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari 26 colors its bars at the top and bottom of the screen from a
// fixed element at that edge: it hit-tests the middle of the edge 4px in,
// ignoring pointer-events. While the phone menu is open, two bars that
// paint nothing give it the colors: the menu at the top, the dimmed page at
// the bottom. Safari looks again only when a fixed element is added or
// removed, so the bars use display, and the top one is put back in its
// place each time the colors change as the menu slides.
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

test('the bars for iOS Safari change with the menu as it slides in and out', async ({
  page,
}) => {
  await load(page);
  // Read in the page each frame, not after another round trip.
  await page.evaluate(() => {
    const [top, bottom] =
      document.querySelectorAll<HTMLElement>('[data-safari-bar]');
    const log: { progress: string; display: string[] }[] = [];
    let moves = 0;
    // Not the end of the log, which the test empties.
    let last: { progress: string; display: string[] } | undefined;
    new MutationObserver((records) => {
      moves += records.filter((record) =>
        [...record.addedNodes].includes(top),
      ).length;
    }).observe(top.parentElement!, { childList: true });
    const frame = () => {
      const progress = top.style.getPropertyValue('--safari-bar-progress');
      const shown = [top, bottom].map(
        (element) => getComputedStyle(element).display,
      );
      if (last?.progress !== progress || last.display.join() !== shown.join()) {
        last = { progress, display: shown };
        log.push(last);
      }
      requestAnimationFrame(frame);
    };
    frame();
    Object.assign(window, { log, moves: () => moves });
  });
  type Log = { progress: string; display: string[] }[];
  const read = () =>
    page.evaluate(() => ({
      log: (window as unknown as { log: Log }).log.splice(0),
      moves: (window as unknown as { moves: () => number }).moves(),
    }));

  await openMenu(page);
  await expect
    .poll(async () => (await read()).log.at(-1), { intervals: [50] })
    .toEqual({ progress: '100%', display: ['block', 'block'] });
  await page.waitForTimeout(100);
  const movesBefore = (await read()).moves;

  await page.keyboard.press('Escape');
  const log: Log = [];
  await expect
    .poll(
      async () => {
        log.push(...(await read()).log);
        return log.at(-1);
      },
      { intervals: [50] },
    )
    .toEqual({ progress: '0%', display: ['none', 'none'] });

  // Steps down while the menu slides out, shown until the end. Then gone,
  // when Safari finds the header again.
  const steps = log.slice(0, -1);
  expect(steps.length).toBeGreaterThan(3);
  for (const [index, step] of steps.entries()) {
    expect(step.display).toEqual(['block', 'block']);
    if (index > 0) {
      expect(parseFloat(step.progress)).toBeLessThan(
        parseFloat(steps[index - 1].progress),
      );
    }
  }
  // The top bar was put back for each new color, so Safari looks again.
  expect((await read()).moves - movesBefore).toBeGreaterThan(3);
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
        const header = bar.parentElement!.firstElementChild!.firstElementChild;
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
