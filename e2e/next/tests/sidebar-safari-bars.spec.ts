import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// iOS Safari 26 colors its bars at the top and bottom of the screen from a
// fixed element at that edge: it hit-tests the middle of the edge 4px in,
// ignoring pointer-events. While the phone menu is open, two bars that
// paint nothing give it the dimmed colors. Safari looks again only when a
// fixed element is added or removed, so the bars use display, and are
// removed when the menu has slid out.
test.use({ viewport: { width: 390, height: 844 } });

const bars = (page: Page) => page.locator('div[aria-hidden="true"][data-open]');

const display = (page: Page) =>
  bars(page).evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).display),
  );

async function openMenu(page: Page) {
  await page.goto('/responsive');
  await waitForHydration(page);
  await expect(bars(page)).toHaveCount(2);
  expect(await display(page)).toEqual(['none', 'none']);
  await page.getByRole('button', { name: 'Menu' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
}

test('the open phone menu has bars for iOS Safari at the screen edges', async ({
  page,
}) => {
  await openMenu(page);
  expect(await display(page)).toEqual(['block', 'block']);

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
});

test('the bars for iOS Safari stay while the menu slides out, then go', async ({
  page,
}) => {
  await openMenu(page);
  // Read in the page as the menu closes, not after another round trip.
  await bars(page)
    .first()
    .evaluate((bar) => {
      const all = [
        ...document.querySelectorAll('div[aria-hidden="true"][data-open]'),
      ];
      new MutationObserver((_, observer) => {
        if (bar.getAttribute('data-open') === 'false') {
          observer.disconnect();
          (window as unknown as { closing: string[] }).closing = all.map(
            (element) => getComputedStyle(element).display,
          );
        }
      }).observe(bar, { attributeFilter: ['data-open'] });
    });

  await page.keyboard.press('Escape');

  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { closing?: string[] }).closing,
      ),
    )
    .toEqual(['block', 'block']);
  await expect.poll(() => display(page)).toEqual(['none', 'none']);
});

test('the top bar for iOS Safari dims the background of the header', async ({
  page,
}) => {
  await page.goto('/responsive');
  await waitForHydration(page);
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
    await page.getByRole('button', { name: 'Menu' }).first().click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();

    const [colors, expected] = await bars(page).evaluateAll(
      (elements, header) => {
        const reference = (color: string) => {
          const element = document.createElement('div');
          element.style.backgroundColor = `color-mix(in srgb, ${color}, black 50%)`;
          document.body.append(element);
          const value = getComputedStyle(element).backgroundColor;
          element.remove();
          return value;
        };
        return [
          elements.map((element) => getComputedStyle(element).backgroundColor),
          [reference(header), reference('var(--colors-surface)')],
        ];
      },
      base,
    );
    expect(colors, background).toEqual(expected);

    await page.keyboard.press('Escape');
    await expect.poll(() => display(page)).toEqual(['none', 'none']);
  }
});
