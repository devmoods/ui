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
