import { expect, test } from '@playwright/test';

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
// Ariakit turns off virtual focus in Safari on a touch screen, which it
// knows by `navigator.maxTouchPoints`. Playwright's WebKit reports 0 even
// with touch, so the touch Safari case sets it. Chromium has touch points,
// but is not Safari, so it always uses virtual focus.
const cases = [
  { name: 'virtual focus', touchPoints: 0 },
  { name: 'touch Safari', touchPoints: 5 },
];

for (const { name, touchPoints } of cases) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`a tap on an option in a scrolled sheet chooses it, and leaves the search field alone (${name}, motion: ${reducedMotion})`, async ({
      page,
      browserName,
    }) => {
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
        }, touchPoints);
      }
      await expectCleanHydration(page, '/picker');
      await page.getByRole('combobox', { name: 'Option' }).tap();
      const sheet = page.getByRole('dialog', { name: 'Option' });
      const list = sheet.getByRole('listbox');
      await expect(list).toBeVisible();
      // Wait until the sheet has slid in, so it stands still under the tap.
      await sheet.evaluate((element) =>
        Promise.all(
          element.getAnimations({ subtree: true }).map((a) => a.finished),
        ),
      );
      const search = sheet.getByRole('combobox', { name: 'Search' });
      // With virtual focus, the search field points at the active option.
      // In touch Safari the options take real focus, so it does not.
      if (touchPoints > 0) {
        await expect(search).not.toHaveAttribute('aria-activedescendant');
      } else {
        await expect(search).toHaveAttribute('aria-activedescendant');
      }

      // The browser has no on-screen keyboard. The page moves the list when
      // the search field gets focus, like the keyboard does, and counts the
      // times. It also keeps the time of the last scroll.
      await search.evaluate((input) => {
        const state = window as unknown as {
          searchFocus: number;
          lastScroll: number;
        };
        state.searchFocus = 0;
        state.lastScroll = 0;
        const listbox = document.querySelector('[role="listbox"]')!;
        listbox.addEventListener('scroll', () => {
          state.lastScroll = performance.now();
        });
        input.addEventListener('focus', () => {
          state.searchFocus += 1;
          listbox.scrollTop -= 200;
        });
      });
      await expect(search).not.toBeFocused();

      const option = list.getByRole('option', {
        name: 'Option 30',
        exact: true,
      });
      await option.evaluate((element) =>
        element.scrollIntoView({ block: 'center' }),
      );
      // A tap on a list that still moves only stops it, so wait until it
      // has not scrolled for a while.
      await page.waitForFunction(() => {
        const { lastScroll } = window as unknown as { lastScroll: number };
        return lastScroll > 0 && performance.now() - lastScroll > 300;
      });
      // Playwright's own tap scrolls the option again when it retries, and
      // a tap on a moving list only stops it. So the page waits until the
      // option has stood still for two frames and is what the finger hits,
      // and the finger taps its middle.
      const point = await option.evaluate(
        (element) =>
          new Promise<{ x: number; y: number }>((resolve) => {
            let last = '';
            const check = () => {
              const box = element.getBoundingClientRect();
              const x = box.left + box.width / 2;
              const y = box.top + box.height / 2;
              const now = `${x},${y}`;
              const hit = element.contains(document.elementFromPoint(x, y));
              if (hit && now === last) {
                resolve({ x, y });
                return;
              }
              last = now;
              requestAnimationFrame(check);
            };
            requestAnimationFrame(check);
          }),
      );
      await page.touchscreen.tap(point.x, point.y);

      await expect(sheet).toBeHidden();
      await expect(page.getByRole('status', { name: 'Chosen' })).toHaveText(
        'option-30',
      );
      expect(
        await page.evaluate(
          () => (window as unknown as { searchFocus: number }).searchFocus,
        ),
      ).toBe(0);
    });
  }
}
