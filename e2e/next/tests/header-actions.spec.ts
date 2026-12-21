import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// A user menu with a long name in the header actions, on a phone. The menu
// button, the logo and the actions stay on one row in the header: the logo
// is cut first, then the long action shrinks. Small actions keep their size,
// in any order. They do not wrap to a row the header has no room for.

const headerSelector = '.test-header';
const darkModeSwitch = `${headerSelector} button[aria-pressed]`;

async function box(page: Page, selector: string) {
  return (await page.locator(selector).first().boundingBox())!;
}

async function boxes(page: Page) {
  return {
    header: await box(page, headerSelector),
    // The first button in the header.
    menu: await box(page, `${headerSelector} button`),
    switch: await box(page, darkModeSwitch),
    user: await box(page, '#user'),
    logo: await box(page, '#logo'),
    // The box around the logo that cuts it.
    logoClip: await box(page, '#logo >> xpath=..'),
  };
}

async function load(page: Page, path: string) {
  await page.goto(path);
  await waitForHydration(page);
}

const middle = (b: { y: number; height: number }) => b.y + b.height / 2;
const right = (b: { x: number; width: number }) => b.x + b.width;

for (const [path, order] of [
  ['/header-actions', 'switch first'],
  ['/header-actions/reversed', 'user menu first'],
] as const) {
  for (const width of [320, 390]) {
    test.describe(`${order}, ${width}px wide`, () => {
      test.use({ viewport: { width, height: 700 } });

      test('the menu button, the logo and the actions stay on one row', async ({
        page,
      }) => {
        await load(page, path);
        const { header, menu, switch: darkMode, user } = await boxes(page);

        // The menu button is in the header, not pushed up out of it.
        expect(menu.y).toBeGreaterThanOrEqual(header.y);
        expect(menu.y + menu.height).toBeLessThanOrEqual(
          header.y + header.height,
        );
        // The actions are on the row with the menu button.
        expect(Math.abs(middle(darkMode) - middle(menu))).toBeLessThan(2);
        expect(Math.abs(middle(user) - middle(menu))).toBeLessThan(2);

        // Nothing on top of the other, and nothing off the screen.
        const [first, second] =
          order === 'switch first' ? [darkMode, user] : [user, darkMode];

        expect(right(menu)).toBeLessThanOrEqual(first.x);
        expect(right(first)).toBeLessThanOrEqual(second.x);
        expect(right(second)).toBeLessThanOrEqual(width);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      });

      test('the dark mode switch keeps its size and can be tapped', async ({
        page,
      }) => {
        await load(page, path);
        const darkMode = page.locator(darkModeSwitch);
        const natural = await darkMode.evaluate(
          (element) => element.scrollWidth,
        );

        expect((await darkMode.boundingBox())!.width).toBeGreaterThanOrEqual(
          natural,
        );

        const pressed = await darkMode.getAttribute('aria-pressed');
        // Fails when something else is on top of the switch.
        await darkMode.click();

        await expect(darkMode).not.toHaveAttribute(
          'aria-pressed',
          pressed ?? '',
        );
      });

      test('the start of the name shows, and the end is cut', async ({
        page,
      }) => {
        await load(page, path);
        const user = await box(page, '#user');
        const [firstLetter, lastLetter] = await page
          .locator('#user')
          .evaluate((element) => {
            const walker = document.createTreeWalker(
              element,
              NodeFilter.SHOW_TEXT,
            );
            const text = walker.nextNode() as Text;
            const letter = (start: number) => {
              const range = document.createRange();
              range.setStart(text, start);
              range.setEnd(text, start + 1);
              const rect = range.getBoundingClientRect();
              return { x: rect.x, width: rect.width };
            };
            return [letter(0), letter(text.data.length - 1)];
          });

        expect(firstLetter.x).toBeGreaterThanOrEqual(user.x);
        expect(right(firstLetter)).toBeLessThanOrEqual(right(user));
        expect(right(lastLetter)).toBeGreaterThan(right(user));
      });

      test('the user menu opens without moving its button', async ({
        page,
      }) => {
        await load(page, path);
        const trigger = page.locator('#user');
        const before = await trigger.boundingBox();
        await trigger.click();

        await expect(
          page.getByRole('menuitem', { name: 'Log out' }),
        ).toBeVisible();
        expect(await trigger.boundingBox()).toEqual(before);

        await page.keyboard.press('Escape');

        await expect(page.getByRole('menu')).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(await trigger.boundingBox()).toEqual(before);
      });
    });
  }
}

test.describe('on a phone, actions that fit', () => {
  test.use({ viewport: { width: 390, height: 700 } });

  test('a logo that is too long is cut, and the actions keep their size', async ({
    page,
  }) => {
    await load(page, '/header-actions');
    // Short actions: the dark mode switch only.
    await page.locator('#user').evaluate((element) => {
      element.style.display = 'none';
    });
    const { menu, switch: darkMode, logo, logoClip } = await boxes(page);
    const natural = await page
      .locator(darkModeSwitch)
      .evaluate((element) => element.scrollWidth);

    expect(darkMode.width).toBeGreaterThanOrEqual(natural);
    expect(logo.x).toBeGreaterThanOrEqual(right(menu));
    expect(logo.width).toBeGreaterThan(logoClip.width);
    expect(right(logoClip)).toBeLessThanOrEqual(darkMode.x);
  });

  test('a small icon button keeps its 44px tap area', async ({ page }) => {
    await load(page, '/header-actions/icon');
    const button = await box(page, '#settings');

    expect(button.width).toBeLessThan(44);

    // The tap area reaches (44px - width) / 2 past each side.
    const reach = (44 - button.width) / 2 - 1;
    const y = middle(button);

    for (const x of [button.x - reach, right(button) + reach]) {
      expect(
        await page.evaluate(
          ([px, py]) =>
            document.elementFromPoint(px, py)?.closest('button')?.id,
          [x, y],
        ),
      ).toBe('settings');
    }
  });
});

test.describe('an account link with a long name, 320px wide', () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test('the name is cut in its column, and the switch can be tapped', async ({
    page,
  }) => {
    await load(page, '/header-actions/link');
    const link = await box(page, '#account');
    const darkMode = page.locator(darkModeSwitch);
    const switchBox = (await darkMode.boundingBox())!;

    expect(right(link)).toBeLessThanOrEqual(switchBox.x);

    // The text does not paint past the link: in the gap after it, and on
    // the switch, the link is not hit.
    const y = middle(link);

    for (const x of [
      right(link) + 1,
      (right(link) + switchBox.x) / 2,
      switchBox.x + switchBox.width / 2,
    ]) {
      expect(
        await page.evaluate(
          ([px, py]) => document.elementFromPoint(px, py)?.closest('a')?.id,
          [x, y],
        ),
      ).toBeUndefined();
    }
    const pressed = await darkMode.getAttribute('aria-pressed');
    await darkMode.click();

    await expect(darkMode).not.toHaveAttribute('aria-pressed', pressed ?? '');
  });
});

test('a short label is centered in a wide button', async ({ page }) => {
  await load(page, '/header-actions');
  const button = await box(page, '#wide');
  const content = await box(page, '#wide > span');

  expect(content.width).toBeLessThan(button.width / 2);
  expect(
    Math.abs(content.x - button.x - (right(button) - right(content))),
  ).toBeLessThan(1);
});

test('a label put at the start of a wide button stays there', async ({
  page,
}) => {
  await load(page, '/header-actions');
  const button = await box(page, '#start');
  const content = await box(page, '#start > span');
  const padding = await page
    .locator('#start')
    .evaluate((element) => parseFloat(getComputedStyle(element).paddingLeft));

  expect(Math.abs(content.x - button.x - padding)).toBeLessThan(2);
});
