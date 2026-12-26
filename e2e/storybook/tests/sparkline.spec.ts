import { expect, test } from '@playwright/test';

test('a narrow Sparkline fits every bar and shows the day under the pointer', async ({
  page,
  hasTouch,
}) => {
  await page.goto('/components/Sparkline');
  const chart = page.getByRole('img', { name: 'Orders per day in June' });
  await chart.scrollIntoViewIfNeeded();
  const bars = chart.locator('> [aria-hidden] > div');

  await expect(bars).toHaveCount(30);

  const bounds = (await chart.boundingBox())!;
  const last = (await bars.last().boundingBox())!;

  expect(last.x + last.width).toBeLessThanOrEqual(
    bounds.x + bounds.width + 0.5,
  );

  for (const day of [1, 16, 30]) {
    const bar = (await bars.nth(day - 1).boundingBox())!;
    const x = bar.x + bar.width / 2;
    const y = bar.y + bar.height / 2;

    expect(bar.width).toBeGreaterThan(0);

    if (hasTouch) {
      const cdp = await page.context().newCDPSession(page);

      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });

      await expect(chart).toHaveAccessibleDescription(
        new RegExp(`^June ${day}:`),
      );

      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await cdp.detach();
    } else {
      await page.mouse.move(x, y);

      await expect(chart).toHaveAccessibleDescription(
        new RegExp(`^June ${day}:`),
      );
    }
  }
});
