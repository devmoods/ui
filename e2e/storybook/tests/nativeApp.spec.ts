import { AxeBuilder } from '@axe-core/playwright';
import { type CDPSession, expect, type Page, test } from '@playwright/test';

const row = (page: Page, name: string) =>
  page.locator('[data-dmk-navigation-view]').last().getByText(name).first();

async function middle(page: Page, name: string) {
  const box = (await row(page, name).boundingBox())!;
  return box.y + box.height / 2;
}

/** Drags a finger sideways, and holds it still before it lifts. */
async function swipe(
  page: Page,
  { x, y, by }: { x: number; y: number; by: number },
) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove', at: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: at, y, id: 1 }],
    });
  await touch('touchStart', x);
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', x + (by * step) / 10);
  }
  await page.waitForTimeout(150);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

const hash = (page: Page) => page.evaluate(() => location.hash);

const colors = {
  light: { base: 'rgb(241, 243, 246)', surface: 'rgb(255, 255, 255)' },
  dark: { base: 'rgb(16, 18, 22)', surface: 'rgb(27, 30, 36)' },
};

const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe('on a phone', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'Needs touch');
  });

  test('a swipe back goes from page to page, from a row and from the chat', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1/materials');
    await swipe(page, {
      x: 120,
      y: await middle(page, 'Plumber tape'),
      by: 240,
    });
    await expect.poll(() => hash(page)).toBe('#job/1');

    await page.goto('/native-app#job/1/chat');
    await expect(page.getByRole('log')).toBeVisible();
    await swipe(page, { x: 120, y: 300, by: 240 });
    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('a swipe on an open row closes it, and one from the edge goes back', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1/materials');
    const y = await middle(page, 'Plumber tape');
    const open = page.locator('[data-swipe-row="open"]');
    await swipe(page, { x: 300, y, by: -160 });
    await expect(open).toHaveCount(1);

    await swipe(page, { x: 120, y, by: 240 });
    await expect(open).toHaveCount(0);
    expect(await hash(page)).toBe('#job/1/materials');

    await swipe(page, { x: 300, y, by: -160 });
    await expect(open).toHaveCount(1);
    await swipe(page, { x: 8, y, by: 240 });
    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('a filter that scrolls keeps its drags, but not from the edge', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1/materials');
    const y = await middle(page, 'Still to buy');
    await swipe(page, { x: 120, y, by: 240 });
    // Longer than the slide of the page.
    await page.waitForTimeout(700);
    expect(await hash(page)).toBe('#job/1/materials');

    await swipe(page, { x: 8, y, by: 240 });
    await expect.poll(() => hash(page)).toBe('#job/1');
  });

  test('the page under a sheet does not move until the sheet is closed', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1');
    await page.getByRole('button', { name: 'More' }).last().tap();
    const sheet = page.getByRole('dialog', {
      name: 'Tap drips in the kitchen',
    });
    await expect(sheet).toHaveAttribute('data-enter');
    await swipe(page, { x: 120, y: 250, by: 240 });
    await page.waitForTimeout(700);
    expect(await hash(page)).toBe('#job/1');

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await swipe(page, { x: 120, y: 500, by: 240 });
    await expect.poll(() => hash(page)).toBe('');
  });

  test('a checkbox in a row that can be tapped leaves no mark beside its box', async ({
    page,
  }) => {
    await page.goto('/native-app#job/1/materials');

    await expect(page.getByRole('checkbox').first()).toHaveCSS(
      'position',
      'absolute',
    );
  });
});

test('no text in the app has too little contrast', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });

    for (const path of ['', '#job/1', '#job/1/materials', '#job/1/chat']) {
      // A new page each time, as only the hash changes.
      await page.goto('about:blank');
      await page.goto(`/native-app${path}`);
      await expect(page.locator('main h1').last()).toBeVisible();
      // The theme is in place.
      await expect
        .poll(() => background(page, 'html'))
        .toBe(colors[colorScheme].base);
      if (path === '') {
        await page.getByRole('searchbox').fill('nothing has this name');
        await expect(page.getByText('No jobs here')).toBeVisible();
      }
      const { violations } = await new AxeBuilder({ page })
        .withRules(['color-contrast'])
        .analyze();

      expect(
        violations.flatMap(({ nodes }) => nodes.map(({ html }) => html)),
        `${colorScheme} ${path}`,
      ).toEqual([]);
    }
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the page and the sheets have the colors of the look, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/native-app');
    await expect(page.getByRole('button', { name: 'New job' })).toBeVisible();
    const { base, surface } = colors[colorScheme];

    // Safari shows the color of <html> behind the notch.
    await expect.poll(() => background(page, 'html')).toBe(base);
    expect(await background(page, 'ul')).toBe(surface);

    await page.getByRole('button', { name: 'New job' }).click();
    const sheet = page.getByRole('dialog', { name: 'New job' });

    await expect(sheet).toHaveCSS('background-color', surface);
    // At the bottom on a phone, and in the middle of a larger screen.
    await expect(sheet).toHaveCSS('border-top-left-radius', '28px');
  });
}
