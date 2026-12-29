import { type Locator, type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// A phone with touch, so the Picker opens in a sheet.
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

// Safari on iPhone focuses an option on a tap, and sends mouse events after
// the touch. Ariakit then moved focus to the search field, which opened the
// keyboard. The sheet moved up over it, the list moved, and the tap only
// stopped the list. The theme picker in the storybook had this bug.
//
// Ariakit turns off virtual focus in Safari on a touch screen. It knows
// Safari by `navigator.vendor` and an Apple `navigator.platform`, and touch
// by `navigator.maxTouchPoints`. Playwright's WebKit reports 0 touch points
// even with touch, and on Linux (CI) its platform is Linux, so the touch
// Safari case sets both, like an iPhone. Chromium is not Safari, so it
// always uses virtual focus.
const cases = [
  { name: 'virtual focus', touchPoints: 0 },
  { name: 'touch Safari', touchPoints: 5 },
];

interface PageState {
  searchFocus: number;
  searchBlursBeforeClick: number;
  lastScroll: number;
}

async function setUp(
  page: Page,
  browserName: string,
  touchPoints: number,
  reducedMotion: 'no-preference' | 'reduce' = 'no-preference',
) {
  test.skip(
    touchPoints > 0 && browserName !== 'webkit',
    'Only Safari has the touch Safari path',
  );

  await page.emulateMedia({ reducedMotion });
  if (touchPoints > 0) {
    await page.addInitScript((points) => {
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {
        get: () => points,
      });
      Object.defineProperty(Navigator.prototype, 'platform', {
        get: () => 'iPhone',
      });
    }, touchPoints);
  }
  await expectCleanHydration(page, '/picker');
}

// Opens the sheet of a Picker with a tap, and waits until it has slid in,
// so it stands still under the next tap. The browser has no on-screen
// keyboard, so the page moves the list when the search field gets focus,
// like the keyboard does. It counts those times, the blurs of the search
// field between a touch and its click, and keeps the time of the last
// scroll.
async function openSheet(page: Page, label: string) {
  await page.getByRole('combobox', { name: label, exact: true }).tap();
  const sheet = page.getByRole('dialog', { name: label, exact: true });
  const list = sheet.getByRole('listbox');

  await expect(list).toBeVisible();

  // The list can be visible offscreen. Until Ariakit adds data-enter,
  // getAnimations() can miss the slide entirely.
  await expect(sheet).toHaveAttribute('data-enter');

  await sheet.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );

  const search = sheet.getByRole('combobox', { name: 'Search' });
  await search.evaluate((input) => {
    const state = window as unknown as PageState;
    state.searchFocus = 0;
    state.searchBlursBeforeClick = 0;
    state.lastScroll = 0;
    let blurs = 0;
    const listbox = input
      .closest('[role="dialog"]')!
      .querySelector('[role="listbox"]')!;
    listbox.addEventListener('scroll', () => {
      state.lastScroll = performance.now();
    });
    input.addEventListener('focus', () => {
      state.searchFocus += 1;
      listbox.scrollTop -= 200;
    });
    input.addEventListener('blur', () => (blurs += 1));
    // Only the blurs of a tap count, from its touch to its click.
    document.addEventListener('pointerdown', () => (blurs = 0), true);
    document.addEventListener(
      'click',
      () => (state.searchBlursBeforeClick = blurs),
      true,
    );
  });
  return { sheet, list, search };
}

const pageState = (page: Page) =>
  page.evaluate(() => {
    const { searchFocus, searchBlursBeforeClick } =
      window as unknown as PageState;
    return { searchFocus, searchBlursBeforeClick };
  });

// Scrolls the option to the middle of the list, waits until the list has
// not scrolled for a while (a tap on a moving list only stops it), and taps
// it. Playwright's own tap scrolls the option again when it retries, so
// check what the finger will hit and tap the middle directly.
async function tapInList(page: Page, list: Locator, name: string) {
  const option = list.getByRole('option', { name, exact: true });
  const scrolled = await option.evaluate((element) => {
    (window as unknown as PageState).lastScroll = 0;
    const listbox = element.closest('[role="listbox"]')!;
    const before = listbox.scrollTop;
    element.scrollIntoView({ block: 'center' });
    return listbox.scrollTop !== before;
  });
  if (scrolled) {
    await page.waitForFunction(() => {
      const { lastScroll } = window as unknown as PageState;
      return lastScroll > 0 && performance.now() - lastScroll > 300;
    });
  }
  const point = await option.evaluate(
    (element) =>
      new Promise<{ x: number; y: number }>((resolve) => {
        const check = () => {
          const box = element.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          if (element.contains(document.elementFromPoint(x, y))) {
            resolve({ x, y });
            return;
          }
          requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
  );
  await page.touchscreen.tap(point.x, point.y);
}

for (const { name, touchPoints } of cases) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`a tap on an option in a scrolled sheet chooses it, and leaves the search field alone (${name}, motion: ${reducedMotion})`, async ({
      page,
      browserName,
    }) => {
      await setUp(page, browserName, touchPoints, reducedMotion);
      const { sheet, list, search } = await openSheet(page, 'Option');
      // With virtual focus, the search field points at the active option.
      // In touch Safari the options take real focus, so it does not.
      if (touchPoints > 0) {
        await expect(search).not.toHaveAttribute('aria-activedescendant');
      } else {
        await expect(search).toHaveAttribute('aria-activedescendant');
      }

      await expect(search).not.toBeFocused();

      await tapInList(page, list, 'Option 30');

      await expect(sheet).toBeHidden();
      await expect(
        page.getByRole('status', { name: 'Chosen', exact: true }),
      ).toHaveText('option-30');
      expect((await pageState(page)).searchFocus).toBe(0);
    });
  }

  // The user tapped the search field and typed, so the keyboard is open. A
  // tap on a result must not blur the field first: the keyboard would move
  // the sheet, and the tap would only stop the list.
  test(`a tap on a result keeps focus in the search field (${name})`, async ({
    page,
    browserName,
  }) => {
    await setUp(page, browserName, touchPoints);
    const { sheet, list, search } = await openSheet(page, 'Option');
    await search.tap();

    await expect(search).toBeFocused();

    // All options match, so the list still scrolls.
    await page.keyboard.type('Option');

    await tapInList(page, list, 'Option 30');

    await expect(sheet).toBeHidden();
    await expect(
      page.getByRole('status', { name: 'Chosen', exact: true }),
    ).toHaveText('option-30');
    expect((await pageState(page)).searchBlursBeforeClick).toBe(0);
  });

  // After a tap on an option, focus is on the field behind the sheet. A
  // hardware keyboard then works as if the search field had focus.
  test(`after a tap on an option, Enter toggles it and the sheet stays open (${name})`, async ({
    page,
    browserName,
  }) => {
    await setUp(page, browserName, touchPoints);
    const { sheet, list, search } = await openSheet(page, 'Options');
    const chosen = page.getByRole('status', { name: 'Chosen options' });

    await tapInList(page, list, 'Option 2');

    await expect(chosen).toHaveText('option-1,option-2');
    await expect(search).not.toBeFocused();

    await page.keyboard.press('Enter');

    await expect(chosen).toHaveText('option-1');
    await expect(sheet).toBeVisible();
  });

  test(`after a tap on an option, typing searches (${name})`, async ({
    page,
    browserName,
  }) => {
    await setUp(page, browserName, touchPoints);
    const { sheet, list, search } = await openSheet(page, 'Options');

    await tapInList(page, list, 'Option 2');
    // A capital letter comes after a Shift keydown, which must not take its
    // place. Backspace edits the search like a letter.
    await page.keyboard.press('Shift+O');
    await page.keyboard.type('ption 3x');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('3');

    await expect(search).toBeFocused();
    await expect(search).toHaveValue('Option 33');
    await expect(sheet.getByRole('option')).toHaveText(['Option 33']);
  });
}

// With a function in `options`. The page has a server that fails the first
// search for "broken".
test('a sheet with options from a server keeps its height, and can try again', async ({
  page,
}) => {
  await expectCleanHydration(page, '/picker');
  const { sheet, list, search } = await openSheet(page, 'From server');
  const height = async () => Math.round((await sheet.boundingBox())!.height);
  const fullHeight = await height();

  await expect(list.getByRole('option')).toHaveCount(40);
  expect(await height()).toBe(fullHeight);

  await search.tap();
  await page.keyboard.type('broken');
  const tryAgain = sheet.getByRole('button', { name: 'Try again' });

  await expect(tryAgain).toBeVisible();
  await expect(list.getByRole('option')).toHaveCount(0);
  expect(await height()).toBe(fullHeight);

  // The edge of a 44px tap area, outside the button that shows.
  const button = (await tryAgain.boundingBox())!;
  await page.touchscreen.tap(
    button.x + button.width / 2,
    button.y + button.height / 2 + 20,
  );

  await expect(list.getByRole('option')).toHaveText(['Option 1']);
  await expect(sheet).toBeVisible();
  expect(await height()).toBe(fullHeight);

  await tapInList(page, list, 'Option 1');

  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole('status', { name: 'Chosen from server' }),
  ).toHaveText('option-1');
  await expect(page.getByRole('combobox', { name: 'From server' })).toHaveText(
    'Option 1',
  );
});

test('Enter right after typing waits for the result from a server', async ({
  page,
}) => {
  await expectCleanHydration(page, '/picker');
  const { sheet, list, search } = await openSheet(page, 'From server');
  const chosen = page.getByRole('status', { name: 'Chosen from server' });

  await expect(list.getByRole('option')).toHaveCount(40);

  await search.focus();
  await page.keyboard.type('Option 2');
  await page.keyboard.press('Enter');

  await expect(chosen).toHaveText('option-3');

  // Option 2, and 20 to 29.
  await expect(list.getByRole('option')).toHaveCount(11);
  await expect(list.locator('[data-active-item]')).toHaveText('Option 2');

  await page.keyboard.press('Enter');

  await expect(chosen).toHaveText('option-2');
  await expect(sheet).toBeHidden();
});

// The heading stuck 4px under the top of the list, and the options that
// scrolled out showed in the gap over it.
for (const { name, isPhone } of [
  { name: 'in the sheet on a phone', isPhone: true },
  { name: 'in the popup on desktop', isPhone: false },
]) {
  test.describe(`group headings ${name}`, () => {
    test.use(
      isPhone
        ? {}
        : {
            viewport: { width: 1280, height: 800 },
            isMobile: false,
            hasTouch: false,
          },
    );

    test('no option shows above the heading while the list scrolls', async ({
      page,
    }) => {
      await expectCleanHydration(page, '/picker');
      await page.getByRole('combobox', { name: 'In groups' }).click();
      const popup = page.getByRole('dialog', { name: 'In groups' });
      const list = popup.getByRole('listbox');

      await expect(list).toBeVisible();
      await expect(popup).toHaveAttribute('data-enter');

      await popup.evaluate((element) =>
        Promise.all(
          element.getAnimations().map((animation) => animation.finished),
        ),
      );

      const result = await list.evaluate((element) => {
        const heading = element.querySelector('[role="group"] > *')!;
        const { top, left, width } = element.getBoundingClientRect();
        const headingTop = () => heading.getBoundingClientRect().top - top;

        element.scrollTop = 0;
        const atStart = headingTop();
        element.scrollTop = 100;
        const scrolled = headingTop();

        const optionsAtTop: string[] = [];
        const end = element.scrollHeight - element.clientHeight;

        for (let scrollTop = 0; scrollTop <= end; scrollTop += 5) {
          element.scrollTop = scrollTop;
          const option = document
            .elementFromPoint(left + width / 2, top + 2)
            ?.closest('[role="option"]');
          if (option) {
            optionsAtTop.push(`${option.textContent} at ${scrollTop}`);
          }
        }
        return { atStart, scrolled, end, optionsAtTop };
      });

      expect(result.end).toBeGreaterThan(1000);
      expect(result.atStart).toBeCloseTo(4, 0);
      expect(result.scrolled).toBeCloseTo(0, 0);
      expect(result.optionsAtTop).toEqual([]);
    });
  });
}

test('TimePicker follows a viewport resize with the field focused', async ({
  page,
}) => {
  await expectCleanHydration(page, '/times');
  const field = page.getByRole('combobox', { name: 'Seconds' });
  await field.tap();

  await expect(field).toBeFocused();

  const dialog = page.getByRole('dialog');

  await expect(dialog).toBeVisible();

  await page.setViewportSize({ width: 390, height: 260 });

  await expect
    .poll(async () => {
      const popup = (await dialog.boundingBox())!;
      const input = (await field.boundingBox())!;
      return popup.y >= input.y + input.height && popup.y + popup.height <= 260;
    })
    .toBe(true);

  await dialog.getByRole('button', { name: 'OK' }).tap();

  await expect(dialog).toBeHidden();
});
