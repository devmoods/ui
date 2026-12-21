// Touch gestures in ImageLightbox. jsdom has no layout, scrolling or
// native touch panning, so these run in a real browser.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

/** A one-finger drag with native touch events, so the browser can scroll. */
async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: type as 'touchStart',
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  await touch('touchStart', from.x, from.y);
  const steps = 10;

  for (let step = 1; step <= steps; step++) {
    await touch(
      'touchMove',
      from.x + ((to.x - from.x) * step) / steps,
      from.y + ((to.y - from.y) * step) / steps,
    );
    await page.waitForTimeout(16);
  }
  await touch('touchEnd', to.x, to.y);
  await cdp.detach();
}

async function openLightbox(page: Page) {
  await expectCleanHydration(page, '/lightbox');
  await page.getByRole('button', { name: 'Show photos' }).tap();
  const dialog = page.getByRole('dialog');

  await expect(dialog).toBeVisible();

  return dialog;
}

test('the thumbnail strip scrolls with a swipe, and a tap shows that photo', async ({
  page,
}) => {
  const dialog = await openLightbox(page);
  const strip = dialog.getByRole('toolbar', { name: 'Images' });
  const scrollLeft = () => strip.evaluate((element) => element.scrollLeft);

  expect(await scrollLeft()).toBe(0);

  const box = (await strip.boundingBox())!;
  const y = box.y + box.height / 2;
  await drag(page, { x: 340, y }, { x: 40, y });

  await expect.poll(scrollLeft).toBeGreaterThan(200);
  // The swipe scrolls the strip, and does not change the photo.
  await expect(dialog.getByRole('img', { name: 'Photo 1' })).toBeVisible();

  const thumbnail = strip.getByRole('button', { name: 'Photo 8' });

  await expect(thumbnail).toBeInViewport();

  await thumbnail.tap();

  await expect(dialog.getByRole('img', { name: 'Photo 8' })).toBeVisible();
  await expect(thumbnail).toHaveAttribute('aria-current', 'true');
});

test('dragging the photo down closes the lightbox', async ({ page }) => {
  const dialog = await openLightbox(page);
  // Start on the photo itself, not on the space around it.
  const box = (await dialog
    .getByRole('img', { name: 'Photo 1' })
    .boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const down = (distance: number) => ({ x: start.x, y: start.y + distance });

  await drag(page, start, down(40));

  // A pull that will close sets this at once on pointerup.
  await expect(dialog).not.toHaveAttribute('data-dismissing');
  await expect(dialog).not.toHaveAttribute('data-pulling');
  await expect(dialog).toBeVisible();

  await drag(page, start, down(250));

  await expect(dialog).toBeHidden();
});

test.describe('deleting photos while the lightbox is open', () => {
  test.use({ hasTouch: false, isMobile: false });

  test('shows the nearest photo, and gives focus back after the last', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/lightbox-delete');
    const opener = page.getByRole('button', { name: 'Show photos' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');

    await expect(dialog).toBeVisible();

    // Go to the last photo, then delete it. The app keeps the index.
    await page.keyboard.press('End');

    await expect(dialog.getByRole('img', { name: 'Photo 3' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Delete Photo 3' }).click();

    await expect(dialog.getByRole('img', { name: 'Photo 2' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Delete Photo 2' }).click();
    await dialog.getByRole('button', { name: 'Delete Photo 1' }).click();

    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe('zoom', () => {
  async function openZoom(page: Page) {
    await expectCleanHydration(page, '/lightbox-zoom');
    await page.getByRole('button', { name: 'Show screenshots' }).tap();
    const dialog = page.getByRole('dialog');

    await expect(dialog).toBeVisible();

    const image = dialog.getByRole('img', { name: 'Terminal' });

    await expect(image).toBeVisible();
    // Wait for the dialog to finish opening, so the image stands still.
    await expect
      .poll(() =>
        dialog.evaluate((element) => getComputedStyle(element).opacity),
      )
      .toBe('1');

    return { dialog, image };
  }

  /** Touch events with more than one finger. Each point is [x, y, id]. */
  async function fingers(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: string, points: [number, number, number][]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: points.map(([x, y, id]) => ({ x, y, id })),
      });
    return { cdp, send };
  }

  /**
   * Two fingers on each side of `at` that move from `from` to `to` px apart.
   * Input.synthesizePinchGesture does not zoom the page in Chromium on
   * Linux, so these are plain touch events, which the browser zooms with.
   * The browser zooms less than the fingers spread, as it waits for them to
   * move a bit first.
   */
  async function pinch(
    page: Page,
    at: { x: number; y: number },
    from: number,
    to: number,
  ) {
    const { cdp, send } = await fingers(page);
    const points = (gap: number): [number, number, number][] => [
      [at.x - gap / 2, at.y, 1],
      [at.x + gap / 2, at.y, 2],
    ];
    await send('touchStart', points(from).slice(0, 1));
    await send('touchStart', points(from));
    const steps = 10;

    for (let step = 1; step <= steps; step++) {
      await send('touchMove', points(from + ((to - from) * step) / steps));
    }
    await send('touchEnd', []);
    await cdp.detach();
  }

  const visualScale = (page: Page) =>
    page.evaluate(() => window.visualViewport!.scale);

  test('a pinch zooms the image around the fingers, and not the page', async ({
    page,
  }) => {
    const { dialog, image } = await openZoom(page);
    const fit = (await image.boundingBox())!;
    // A spot on the image, left of its middle.
    const spot = { x: fit.x + fit.width * 0.3, y: fit.y + fit.height * 0.4 };
    const ratio = {
      x: (spot.x - fit.x) / fit.width,
      y: (spot.y - fit.y) / fit.height,
    };

    await pinch(page, spot, 50, 150);

    const zoomed = (await image.boundingBox())!;

    expect(zoomed.width).toBeGreaterThan(fit.width * 2.5);
    // The same spot of the image is still between the fingers.
    expect(zoomed.x + zoomed.width * ratio.x).toBeCloseTo(spot.x, -1);
    expect(zoomed.y + zoomed.height * ratio.y).toBeCloseTo(spot.y, -1);
    await expect(
      dialog.getByRole('button', { name: /^Reset zoom \(\d+\s?%\)$/ }),
    ).not.toHaveText(/^100\s?%$/);
    // The caption and the buttons are still there.
    await expect(dialog.getByText('A tall screenshot')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible();
    // Last, so a page zoom that comes late has time to show.
    expect(await visualScale(page)).toBe(1);
  });

  test('the finger left after a pinch moves the image, and does not change it', async ({
    page,
  }) => {
    const { dialog, image } = await openZoom(page);
    const { cdp, send } = await fingers(page);
    const y = 300;
    await send('touchStart', [[170, y, 1]]);
    await send('touchStart', [
      [170, y, 1],
      [220, y, 2],
    ]);
    for (let step = 1; step <= 10; step++) {
      await send('touchMove', [
        [170 - step * 6, y, 1],
        [220 + step * 6, y, 2],
      ]);
    }
    // touchEnd lists the fingers that are lifted.
    await send('touchEnd', [[280, y, 2]]);
    const before = (await image.boundingBox())!;

    for (let step = 1; step <= 10; step++) {
      await send('touchMove', [[110 - step * 25, y, 1]]);
    }
    await send('touchEnd', [[-140, y, 1]]);
    await cdp.detach();

    const after = (await image.boundingBox())!;

    expect(after.x).toBeLessThan(before.x);

    // It stays inside its edges.
    const width = page.viewportSize()!.width;

    expect(after.x + after.width).toBeGreaterThanOrEqual(width - 1);
    await expect(image).toBeVisible();
    await expect(dialog).toBeVisible();
    expect(await visualScale(page)).toBe(1);

    // A double-tap goes back to fit size, and a swipe changes image again.
    await page.touchscreen.tap(195, 400);
    await page.touchscreen.tap(195, 400);

    await expect
      .poll(async () => (await image.boundingBox())!.width)
      .toBeLessThan(width);
    await expect(
      // English words, with the numbers of nb-NO (the layout).
      dialog.getByRole('button', { name: /^Reset zoom \(100\s%\)$/ }),
    ).toBeVisible();

    await drag(page, { x: 300, y: 400 }, { x: 60, y: 400 });

    await expect(dialog.getByRole('img', { name: 'Landscape' })).toBeVisible();
  });

  test('two fingers that move together do not zoom', async ({ page }) => {
    const { image } = await openZoom(page);
    const fit = (await image.boundingBox())!;
    const { cdp, send } = await fingers(page);

    for (const dx of [-15, 15]) {
      await send('touchStart', [[150, 300, 1]]);
      await send('touchStart', [
        [150, 300, 1],
        [250, 300, 2],
      ]);
      for (let step = 1; step <= 4; step++) {
        await send('touchMove', [
          [150 + dx * step, 300, 1],
          [250 + dx * step, 300, 2],
        ]);
      }
      await send('touchEnd', [
        [150 + dx * 4, 300, 1],
        [250 + dx * 4, 300, 2],
      ]);

      expect((await image.boundingBox())!.width).toBeCloseTo(fit.width, 0);
    }
    await cdp.detach();
  });

  test('a cancelled pinch keeps the zoom, and does not change or close it', async ({
    page,
  }) => {
    const { dialog, image } = await openZoom(page);
    const fit = (await image.boundingBox())!;
    const { cdp, send } = await fingers(page);
    await send('touchStart', [[170, 300, 1]]);
    await send('touchStart', [
      [170, 300, 1],
      [220, 300, 2],
    ]);
    for (let step = 1; step <= 10; step++) {
      await send('touchMove', [
        [170 - step * 6, 300 + step * 10, 1],
        [220 + step * 6, 300 + step * 10, 2],
      ]);
    }
    await send('touchCancel', []);
    await cdp.detach();

    expect((await image.boundingBox())!.width).toBeGreaterThan(fit.width);
    await expect(image).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toHaveAttribute('data-pulling');
  });

  test('a new image that is still loading is hidden at once', async ({
    page,
  }) => {
    const { image } = await openZoom(page);
    // Image sets this while a new src loads. The zoom transition of the
    // lightbox must not give it a fade out.
    const durations = await image.evaluate((element) => {
      element.setAttribute('data-state', 'loading');
      return getComputedStyle(element).transitionDuration;
    });

    expect(durations.split(', ').every((value) => value === '0s')).toBe(true);
  });

  test('outside the lightbox, a pinch still zooms the page', async ({
    page,
  }) => {
    await expectCleanHydration(page, '/lightbox-zoom');
    await pinch(page, { x: 195, y: 200 }, 50, 200);

    await expect.poll(() => visualScale(page)).toBeGreaterThan(1.5);
  });
});
