import { expect, test, type Locator } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/field-layout');
});

test('compact counter stays small with a mouse', async ({ page }) => {
  await expect(page.getByRole('spinbutton')).toHaveCSS('height', '32px');
});

test('the disabled mixed mark is visible and distinct from checked', async ({
  page,
}) => {
  const colors = (name: string) =>
    page.getByRole('checkbox', { name }).evaluate((input) => {
      const box = input.nextElementSibling!;
      return {
        fill: getComputedStyle(box).backgroundColor,
        mark: getComputedStyle(box, '::after').borderBottomColor,
      };
    });
  const mixed = await colors('Some');
  const checked = await colors('All');

  expect(mixed.fill).not.toBe(mixed.mark);
  expect(checked.fill).not.toBe(checked.mark);
  expect(mixed).not.toEqual(checked);
});

test('rating inputs do not extend the scroll area in RTL', async ({ page }) => {
  const row = page.locator('[dir=rtl]');
  await row.evaluate((e) => {
    e.style.position = 'relative';
  });

  expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
});

test('disabled uploads and chip hover survive browsers dropping :has rules', async ({
  page,
}) => {
  await page.evaluate(() => {
    function dropUnsupported(group: CSSStyleSheet | CSSGroupingRule) {
      for (let i = group.cssRules.length - 1; i >= 0; i--) {
        const rule = group.cssRules[i];
        if (
          rule instanceof CSSStyleRule &&
          rule.selectorText.includes(':has(')
        ) {
          group.deleteRule(i);
        } else if (rule instanceof CSSGroupingRule) {
          dropUnsupported(rule);
        }
      }
    }
    for (const sheet of document.styleSheets) {
      dropUnsupported(sheet);
    }
  });

  await expect
    .soft(page.getByText('Upload'))
    .toHaveCSS('cursor', 'not-allowed');

  const chip = page.locator('label').filter({ hasText: 'Other' });
  const before = await chip.evaluate((e) => getComputedStyle(e).borderColor);
  await chip.hover();

  await expect(chip).not.toHaveCSS('border-color', before);
});

test.describe('touch', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  async function checkTarget(control: Locator) {
    await control.evaluate((e) => e.scrollIntoView({ block: 'center' }));

    expect(
      await control.evaluate((e) => {
        const box = e.getBoundingClientRect();
        return [
          [0, 21],
          [0, -21],
          [21, 0],
          [-21, 0],
        ].every(([dx, dy]) =>
          e.contains(
            document.elementFromPoint(
              box.x + box.width / 2 + dx,
              box.y + box.height / 2 + dy,
            ),
          ),
        );
      }),
    ).toBe(true);
  }

  test('compact counter has room for fingers', async ({ page }) => {
    await checkTarget(page.getByRole('spinbutton'));
    for (const name of ['Increase', 'Decrease']) {
      await checkTarget(page.getByRole('button', { name }));
    }
  });

  test('the dark mode icon has a full tap area', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Dark mode' });
    await button.evaluate((e) => {
      e.style.padding = '0';
    });
    await checkTarget(button);
  });

  test('short toggle options keep a full tap area', async ({ page }) => {
    await checkTarget(page.locator('label').filter({ hasText: /^S$/ }));
  });

  test('search clear leaves the custom button its taps', async ({ page }) => {
    const clear = page.getByRole('button', { name: 'Clear search' });
    const go = page.getByRole('button', { name: 'Go', exact: true });
    const box = (await clear.boundingBox())!;

    expect((await go.boundingBox())!.x).toBeGreaterThanOrEqual(
      box.x + box.width / 2 + 22,
    );

    await checkTarget(clear);
    await checkTarget(go);
  });

  test('the formula bar and fill handle have room for fingers', async ({
    page,
  }) => {
    await checkTarget(page.getByTestId('spreadsheet-fill-handle'));
    for (const name of ['Cell address', 'Cell content']) {
      await checkTarget(page.getByRole('textbox', { name }));
    }
  });

  test('a tap near the fill handle selects or edits a narrow cell and a drag fills', async ({
    page,
  }) => {
    const handle = page.getByTestId('spreadsheet-fill-handle');
    await handle.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const session = await page.context().newCDPSession(page);
    const cell = (row: number) =>
      page.locator(`[role=grid] [data-row="${row}"] [data-col="1"]`);

    const center = async (target: Locator) => {
      const box = (await target.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };

    const tap = async () =>
      session.send('Input.synthesizeTapGesture', {
        ...(await center(cell(0))),
        gestureSourceType: 'touch',
      });
    await tap();

    await expect(
      page.getByRole('textbox', { name: 'Cell address' }),
    ).toHaveValue('B1');

    await tap();
    const editor = page.locator('[role=grid] textarea');

    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('B');

    await page.keyboard.press('Escape');
    const start = await center(handle);
    const target = await center(cell(2));
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [start],
    });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [target],
    });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });

    await expect(cell(2)).toHaveText('B');
  });

  test('pressing a slider gives visual feedback', async ({ page }) => {
    const slider = page.getByRole('slider');
    await slider.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const box = (await slider.boundingBox())!;
    const session = await page.context().newCDPSession(page);
    const before = await slider.screenshot();
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    try {
      await expect.poll(() => slider.screenshot()).not.toEqual(before);
    } finally {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    }

    await expect.poll(() => slider.screenshot()).toEqual(before);
  });

  for (const step of [2, 12]) {
    test(`a pull in ${step}px steps refreshes once`, async ({ page }) => {
      const list = page.getByTestId('pull');
      const box = (await list.boundingBox())!;
      const session = await page.context().newCDPSession(page);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      for (let dy = step; dy <= 120; dy += step) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y + dy }],
        });
      }
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });

      await expect(list).toHaveText('Refreshes 1');
      // A second refresh during the spin must also fail this check.
      await expect(list).not.toHaveAttribute('aria-busy', 'true');
      await expect(list).toHaveText('Refreshes 1');
    });
  }

  test('a pull leaves a scroll already claimed by the browser alone', async ({
    page,
  }) => {
    const list = page.getByTestId('pull');
    const cancelled = await list.evaluate((el) => {
      const touch = (y: number) =>
        new Touch({ target: el, identifier: 1, clientX: 100, clientY: y });

      const send = (type: string, y: number, cancelable = true) =>
        el.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            cancelable,
            touches: type === 'touchend' ? [] : [touch(y)],
          }),
        );
      send('touchstart', 20);
      const first = send('touchmove', 25);
      send('touchmove', 130, false);
      send('touchend', 130);
      return !first;
    });

    expect(cancelled).toBe(false);
    await expect(list).toHaveText('Refreshes 0');
  });

  for (const end of ['touchend', 'touchcancel']) {
    test(`a slider releases on ${end} with another finger elsewhere`, async ({
      page,
    }) => {
      const slider = page.getByRole('slider');
      await slider.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const before = await slider.screenshot();
      await slider.evaluate((el) => {
        const first = new Touch({ target: el, identifier: 1 });
        el.dispatchEvent(
          new TouchEvent('touchstart', {
            bubbles: true,
            touches: [first],
            targetTouches: [first],
          }),
        );
      });

      await expect.poll(() => slider.screenshot()).not.toEqual(before);

      await slider.evaluate((el, type) => {
        const other = new Touch({ target: document.body, identifier: 2 });
        el.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            touches: [other],
            targetTouches: [],
          }),
        );
      }, end);

      await expect.poll(() => slider.screenshot()).toEqual(before);
    });
  }
});
