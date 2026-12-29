import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration, watchErrors } from './helpers';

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
    expect(await bottoms(page)).toEqual([16, 16]);

    // The text has more room than the button at the other end.
    const text = (await bar(page).locator('span').first().boundingBox())!;

    expect(Math.round(barBox.x + barBox.width - text.x - text.width)).toBe(19);
  });

  test('they stay apart in a part of the page with another direction', async ({
    page,
  }) => {
    const more = bar(page).getByRole('button', { name: 'More' });

    for (const [outer, inner] of [
      ['rtl', 'ltr'],
      ['ltr', 'rtl'],
    ]) {
      await page.evaluate(
        ([root, main]) => {
          document.documentElement.dir = root;
          document.querySelector('main')!.dir = main;
        },
        [outer, inner],
      );

      const barBox = (await bar(page).boundingBox())!;
      const buttonBox = (await button(page).boundingBox())!;
      const [first, last] =
        inner === 'ltr' ? [barBox, buttonBox] : [buttonBox, barBox];

      expect(first.x).toBe(24);
      expect(Math.round(last.x + last.width)).toBe(390 - 24);
      expect(first.x + first.width).toBeLessThan(last.x);

      // Throws when something lies over them.
      await more.click({ trial: true });
      await button(page).click({ trial: true });
    }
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

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`Tab does not reach them while they fade (motion: ${reducedMotion})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });

      // Hold the fade, so the test does not depend on speed.
      await page.addStyleTag({
        content:
          '* { transition-delay: 60s !important; transition-duration: 60s !important; }',
      });

      const search = page.getByRole('textbox', { name: 'Search' });
      const more = page.locator('nav button[aria-label=More]');
      const canGetFocus = () =>
        more.evaluate((element: HTMLElement) => {
          element.focus({ preventScroll: true });
          return document.activeElement === element;
        });

      expect(await canGetFocus()).toBe(true);

      // At once, in the same task as the field gets focus.
      const atOnce = await search.evaluate((element: HTMLElement) => {
        const target = document.querySelector<HTMLElement>(
          'nav button[aria-label=More]',
        )!;
        element.focus();
        target.focus({ preventScroll: true });
        return document.activeElement === target;
      });

      expect(atOnce).toBe(false);

      // Long after, when it still fades.
      await page.waitForTimeout(600);

      await expect(more).toHaveCSS('visibility', 'visible');
      expect(await canGetFocus()).toBe(false);
      await expect(search).toBeFocused();

      // When the user stops writing before it has faded.
      await search.blur();

      expect(await canGetFocus()).toBe(true);
    });
  }

  test('they can be used when a field with focus is removed', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const field = document.createElement('input');
      document.querySelector('main')!.prepend(field);
      field.focus();
      field.remove();
    });

    await button(page).click();

    await expect(bar(page)).toBeVisible();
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

    // The text is cut in its own box, and the view does not scroll sideways.
    const widths = await view.evaluate((element) => {
      const text = element.querySelector('nav > span')!;
      return {
        view: element.scrollWidth - element.clientWidth,
        isCut: text.scrollWidth > text.clientWidth,
        overflow: getComputedStyle(text).overflowX,
      };
    });

    expect(widths).toEqual({ view: 0, isCut: true, overflow: 'hidden' });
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

for (const dir of ['ltr', 'rtl']) {
  test(`a long button does not push another under FloatingButton (${dir})`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/floating/actions');
    await page.evaluate((value) => {
      document.documentElement.dir = value;
    }, dir);

    for (const [name, result] of [
      ['Show all notes and reminders for this week', 'all'],
      ['More', 'more'],
      ['New note', 'new'],
    ]) {
      const box = (await page.getByRole('button', { name }).boundingBox())!;

      // A round button keeps its size.
      expect(box.width).toBeGreaterThanOrEqual(44);

      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

      await expect(page.getByText(`Last: ${result}`)).toBeVisible();
    }
  });
}

for (const [opener, title] of [
  ['New note', 'sheet'],
  ['Center', 'center'],
  ['Drawer', 'drawer'],
]) {
  test(`focus goes back to them from a field in a modal (${title})`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/floating/modal');
    const open = page.getByRole('button', { name: opener });
    const field = page.getByRole('textbox', { name: 'Text' });

    // With the keyboard, as Safari does not focus a button that is clicked.
    await open.focus();
    await open.press('Enter');
    await field.click();

    // A bar in the modal is away, like on a page.
    await expect(page.getByLabel(`Bar in ${title}`)).toBeHidden();

    await field.press('Escape');

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(open).toBeFocused();
  });
}

// A `view` is one of a MobileNavigationStack, and a `dialog` is one that is not
// modal, so the page beside it can have focus.
for (const [place, barIn, fieldIn, result] of [
  ['page', 'itself', 'view', 'away'],
  ['page', 'view', 'itself', 'stays'],
  ['page', 'view', 'view', 'away'],
  ['page', 'dialog', 'itself', 'stays'],
  ['page', 'itself', 'dialog', 'stays'],
  ['page', 'dialog', 'dialog', 'away'],
  ['sheet', 'itself', 'view', 'away'],
  ['sheet', 'view', 'itself', 'stays'],
  ['sheet', 'view', 'view', 'away'],
]) {
  test(`in a ${place}: a bar in ${barIn} ${result} for a field in ${fieldIn}`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/floating/modal');
    if (place === 'sheet') {
      await page.getByRole('button', { name: 'New note' }).click();

      await expect(page.getByRole('dialog')).toBeVisible();
    }
    const floatingBar = page.locator(
      `nav[aria-label="${place === 'sheet' ? 'Bar in sheet' : 'Notes'}"]`,
    );

    await expect(floatingBar).toBeVisible();

    await floatingBar.evaluate(
      (element, [barParent, fieldParent]) => {
        const barPlace = element.parentElement!.parentElement!;
        const container = barPlace.parentElement!;
        const part = document.createElement(
          [barParent, fieldParent].includes('dialog') ? 'dialog' : 'div',
        );
        if (part instanceof HTMLDialogElement) {
          part.open = true;
        } else {
          part.dataset.dmkNavigationView = '';
        }
        container.append(part);

        if (barParent !== 'itself') {
          part.append(barPlace);
        }

        const field = document.createElement('input');
        (fieldParent === 'itself' ? container : part).append(field);
        field.focus({ preventScroll: true });
      },
      [barIn, fieldIn],
    );

    if (result === 'away') {
      await expect(floatingBar).toBeHidden();
    } else {
      // It is inert at once when it starts to go away.
      expect(
        await floatingBar.evaluate((element) => element.closest('[inert]')),
      ).toBeNull();
      await expect(floatingBar).toBeVisible();
    }
  });
}

test('they follow new padding on a page with a fixed height', async ({
  page,
}) => {
  await expectCleanHydration(page, '/floating/fixed');
  const errors = watchErrors(page);
  const main = page.getByRole('main');
  const gaps = () =>
    main.evaluate((element) => {
      element.scrollTo(0, element.scrollHeight);
      const { bottom } = element.getBoundingClientRect();
      const bottomOf = (selector: string) =>
        element.querySelector(selector)!.getBoundingClientRect().bottom;
      const { top } = element.querySelector('nav')!.getBoundingClientRect();

      return {
        bar: Math.round(bottom - bottomOf('nav')),
        button: Math.round(bottom - bottomOf('[aria-label="New note"]')),
        isLastRowClear: bottomOf('p:last-of-type') < top,
      };
    });
  const inPlace = { bar: 16, button: 16, isLastRowClear: true };

  await expect.poll(gaps).toEqual(inPlace);

  const changePadding = async (padding: string) => {
    await page.getByRole('button', { name: 'Change padding' }).click();

    await expect(main).toHaveCSS('padding-bottom', padding);

    await expect.poll(gaps).toEqual(inPlace);

    // Also before the end.
    await main.evaluate((element) => element.scrollTo(0, 100));
    const barBox = (await bar(page).boundingBox())!;
    const box = (await main.boundingBox())!;

    expect(Math.round(box.y + box.height - barBox.y - barBox.height)).toBe(16);
  };

  await changePadding('50px');
  // More than the room for the bar.
  await changePadding('130px');
  await changePadding('0px');
  await changePadding('50px');

  // The padding moves to the other end, so the page and its content keep their
  // sizes.
  const swap = page.getByRole('button', { name: 'Swap' });
  await swap.click();

  await expect(main).toHaveCSS('padding-bottom', '20px');
  await expect.poll(gaps).toEqual(inPlace);

  await swap.click();

  await expect(main).toHaveCSS('padding-bottom', '50px');
  await expect.poll(gaps).toEqual(inPlace);

  // Also when the page is too short to scroll.
  await page.getByRole('button', { name: 'Few' }).click();

  await expect.poll(gaps).toEqual(inPlace);

  await changePadding('130px');
  await changePadding('0px');

  // Like "ResizeObserver loop completed with undelivered notifications".
  expect(errors).toEqual([]);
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
