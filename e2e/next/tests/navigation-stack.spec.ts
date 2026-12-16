import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/navigation-stack');
});

async function drag(page: Page, y: number, start = 10, end = 190) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    x?: number,
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x == null ? [] : [{ x, y }],
    });
  await touch('touchStart', start);
  return {
    async move() {
      for (let i = 1; i <= 8; i++) {
        await touch('touchMove', start + ((end - start) * i) / 8);
      }
    },
    end: () => touch('touchEnd'),
    cancel: () => touch('touchCancel'),
  };
}

const left = (element: Locator) =>
  element.evaluate((el) => el.getBoundingClientRect().left);

test('scrubbing the first point keeps the chart on screen', async ({
  page,
}) => {
  const finger = await drag(page, 60, 20);
  await expect(page.locator('strong')).toHaveText('10');
  await finger.move();
  await expect(page.locator('strong')).toHaveText('20');
  await expect(page.locator('strong')).toBeVisible();
  await finger.end();
  expect(await left(page.getByLabel('Visits'))).toBe(16);
  await expect(page.locator('output')).toHaveText('Outer 0, inner 0');
});

test('a covered modal releases its focus trap and the new view accepts taps', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open dialog' }).tap();
  await page.getByLabel('Draft').fill('Unsaved');
  await page.getByRole('button', { name: 'Push view' }).tap();
  await expect(page.getByRole('dialog', { includeHidden: true })).toBeHidden();
  const button = page.getByRole('button', { name: 'Return to options' });
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await button.tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('Draft')).toHaveValue('Unsaved');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('reduced motion requests Back on release without waiting for a slide', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const finger = await drag(page, 440);
  await finger.move();
  await finger.end();
  await expect(page.locator('output')).toHaveText('Outer 1, inner 0');
  await page.getByRole('button', { name: 'Finish pop' }).tap();
  await expect(page.getByTestId('outer')).toHaveText('Home');
});

test('the slide waits for the transition and stays off screen through an async pop', async ({
  page,
}) => {
  await page.clock.install();
  const panel = page.getByTestId('outer').locator(':scope > :last-child');
  await panel.evaluate((element) => {
    window.addEventListener(
      'pointerup',
      () => {
        const slide = element
          .getAnimations()
          .find(
            (animation) =>
              animation instanceof CSSTransition &&
              animation.transitionProperty === 'transform',
          )!;
        slide.pause();
        slide.currentTime = Number(slide.effect!.getTiming().duration) / 2;
      },
      { once: true },
    );
  });
  const finger = await drag(page, 440);
  await finger.move();
  await finger.end();
  const paused = await left(panel);
  expect(paused).toBeGreaterThan(180);
  expect(paused).toBeLessThan(390);
  await page.clock.fastForward(1000);
  expect(await left(panel)).toBeCloseTo(paused);
  await expect(page.locator('output')).toHaveText('Outer 0, inner 0');
  await panel.evaluate((el) => el.getAnimations()[0].play());
  await expect(page.locator('output')).toHaveText('Outer 1, inner 0');
  await page.clock.fastForward(1000);
  expect(await left(panel)).toBe(390);
  await page.getByRole('button', { name: 'Finish pop' }).tap();
  await expect(panel).toHaveText('Home');
  await expect(page.locator('output')).toHaveText('Outer 1, inner 0');
});

test('a wide direct child can be panned to the far end', async ({ page }) => {
  await page.getByRole('button', { name: 'Wide content' }).tap();
  for (let i = 0; i < 2; i++) {
    const finger = await drag(page, 440, 360, 20);
    await finger.move();
    await finger.end();
  }
  await expect(page.getByText('Far end')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('output')).toHaveText('Outer 0, inner 0');
});

test('only the inner stack handles a drag and both panels settle after cancellation or a declined pop', async ({
  page,
}) => {
  const inner = page.getByTestId('inner');
  const item = inner.getByText('Nested item');
  const y = (await inner.boundingBox())!.y + 50;
  for (const action of ['cancel', 'end'] as const) {
    const finger = await drag(page, y);
    await finger.move();
    expect(await left(inner)).toBe(0);
    expect(await left(item)).toBeGreaterThan(100);
    await finger[action]();
    await expect.poll(() => left(item)).toBe(0);
    expect(await left(inner)).toBe(0);
    await expect(page.locator('output')).toHaveText(
      action === 'cancel' ? 'Outer 0, inner 0' : 'Outer 0, inner 1',
    );
  }
});
