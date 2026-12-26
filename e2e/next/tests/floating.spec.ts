import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 700 } });

const bar = (page: Page) => page.getByRole('navigation', { name: 'Notes' });

const button = (page: Page) =>
  page.getByRole('button', { name: 'New note', includeHidden: true });

/** How far the bottom of an element is from the bottom of the window. */
const below = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;

  return Math.round(700 - box.y - box.height);
};

const bottoms = async (page: Page) => [
  await below(bar(page)),
  await below(button(page)),
];

test.describe('when the window scrolls', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/floating');
  });

  test('the bar and the button stay on one line at the bottom', async ({
    page,
  }) => {
    expect(await bottoms(page)).toEqual([16, 16]);

    await page.evaluate(() =>
      window.scrollTo({ top: 500, behavior: 'instant' }),
    );

    expect(await bottoms(page)).toEqual([16, 16]);

    // At the end, the padding of the page must not lift them, and the last
    // row is clear of them.
    await page.evaluate(() =>
      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: 'instant',
      }),
    );

    expect(await bottoms(page)).toEqual([16, 16]);

    const last = (await page
      .getByRole('link', { name: 'Note 40', exact: true })
      .boundingBox())!;
    const barBox = (await bar(page).boundingBox())!;

    expect(last.y + last.height).toBeLessThan(barBox.y);
    expect(barBox.height).toBe(56);
    // The page has 24px at its sides already.
    expect(barBox.x).toBe(24);

    // Also on a page that is shorter than the screen.
    await page.getByRole('button', { name: 'Change length' }).click();
    await expect(bar(page)).toContainText('2 notes');

    expect(await bottoms(page)).toEqual([16, 16]);
  });

  test('they change sides when the page is read from the right', async ({
    page,
  }) => {
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
    });
    const barBox = (await bar(page).boundingBox())!;
    const buttonBox = (await button(page).boundingBox())!;

    // The page has 24px at its sides.
    expect(Math.round(barBox.x + barBox.width)).toBe(390 - 24);
    expect(buttonBox.x).toBe(24);
    await expect(bar(page)).toHaveCSS('padding-right', '18px');
    expect(await bottoms(page)).toEqual([16, 16]);
  });

  test('they are away while a text field has focus', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search' });

    // A checkbox opens no keyboard.
    await page.getByRole('checkbox', { name: 'Only mine' }).focus();
    await expect(bar(page)).toBeVisible();

    await search.focus();
    await expect(bar(page)).toBeHidden();
    await expect(button(page)).toBeHidden();

    const gotFocus = await button(page).evaluate((element) => {
      (element as HTMLElement).focus();
      return document.activeElement === element;
    });

    expect(gotFocus).toBe(false);

    await search.blur();
    await expect(bar(page)).toBeVisible();
    await expect(button(page)).toBeVisible();
  });

  test('a link that gets focus is not behind the bar', async ({ page }) => {
    // Safari does not go to links with Tab.
    await page.getByRole('textbox', { name: 'Search' }).press('Tab');

    for (const name of ['Note 14', 'Note 15', 'Note 16', 'Note 17']) {
      const link = page.getByRole('link', { name, exact: true });
      await link.focus();
      await expect
        .poll(async () => {
          const box = (await link.boundingBox())!;
          const barBox = (await bar(page).boundingBox())!;
          return box.y + box.height <= barBox.y;
        })
        .toBe(true);
    }
  });
});

test.describe('in a navigation stack', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/floating/stack');
  });

  test('they stay over the home indicator while the view scrolls', async ({
    page,
  }) => {
    const view = page.locator('[data-dmk-navigation-view]');

    for (const top of [0, 500, 100_000]) {
      await view.evaluate((element, y) => element.scrollTo(0, y), top);

      expect(await bottoms(page)).toEqual([29, 29]);
    }

    // A long text does not push the bar under the button.
    const barBox = (await bar(page).boundingBox())!;
    const buttonBox = (await button(page).boundingBox())!;

    expect(barBox.x).toBe(16);
    expect(barBox.x + barBox.width).toBeLessThanOrEqual(buttonBox.x - 8);
    expect(buttonBox.x + buttonBox.width).toBe(374);
  });

  test('the last field is over the keyboard, and they come back after', async ({
    page,
  }) => {
    // Playwright has no keyboard on the screen, so set what the browser says.
    const setVisibleHeight = (height: number) =>
      page.evaluate((value) => {
        const viewport = window.visualViewport!;
        Object.defineProperty(viewport, 'height', {
          configurable: true,
          value,
        });
        viewport.dispatchEvent(new Event('resize'));
      }, height);
    const comment = page.getByRole('textbox', { name: 'Comment' });

    await comment.focus();
    await setVisibleHeight(400);

    const box = (await comment.boundingBox())!;

    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(400);
    await expect(bar(page)).toBeHidden();
    await expect(button(page)).toBeHidden();

    await comment.blur();
    await setVisibleHeight(700);

    await expect(bar(page)).toBeVisible();
    // They slide back in place.
    await expect.poll(() => bottoms(page)).toEqual([29, 29]);
  });

  test('a field in the bar does not hide the bar', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Filter' }).focus();

    await expect(button(page)).toBeHidden();
    await expect(bar(page)).toBeVisible();
  });

  test('a field in one view does not hide the bar of another', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();

    await expect(page.getByLabel('Save')).toBeHidden();
    await expect(button(page)).toHaveCSS('visibility', 'visible');
  });
});

test('the bar is solid for less transparency', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can emulate it');
  await expectCleanHydration(page, '/floating');
  const look = () =>
    bar(page).evaluate((element) => {
      const { backdropFilter, backgroundColor } = getComputedStyle(element);
      return [backdropFilter, backgroundColor];
    });

  expect((await look())[0]).toContain('blur');

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });

  expect(await look()).toEqual(['none', 'rgb(255, 255, 255)']);
});
