// SegmentedControl in a real browser: taps, sizes, focus and the disabled
// look. jsdom has no layout.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const segment = (page: Page, group: string, label: string) =>
  page.locator(`#${group} label`, { hasText: label });

const checked = (page: Page, group: string) =>
  page
    .locator(`#${group} input[type="radio"]:checked`)
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/segmented');
  });

  // Two small controls in a dense theme, stacked with the gap of Stack. A
  // finger 21px from the middle of a segment hits that segment, also on
  // the side that faces the other control.
  // Also for full width controls in a plain block, where margins of the
  // two would collapse into one.
  for (const [top, bottom] of [
    ['top', 'bottom'],
    ['block-top', 'block-bottom'],
  ]) {
    test(`a tap near the gap goes to the control it is meant for (#${top})`, async ({
      page,
    }) => {
      const middle = async (locator: Locator) => {
        await locator.scrollIntoViewIfNeeded();
        const box = (await locator.boundingBox())!;
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const above = await middle(segment(page, top, 'B'));
      const below = await middle(segment(page, bottom, 'B'));

      await page.touchscreen.tap(above.x, above.y + 21);
      await expect.poll(() => checked(page, top)).toEqual(['b']);
      expect(await checked(page, bottom)).toEqual([]);

      await page.touchscreen.tap(below.x, below.y - 21);
      await expect.poll(() => checked(page, bottom)).toEqual(['b']);
    });
  }

  test('long counts stay in their segment and the page does not scroll sideways', async ({
    page,
  }) => {
    const outside = await page.locator('#long label').evaluateAll((labels) =>
      labels.filter((label) => {
        const box = label.getBoundingClientRect();
        const count = label.lastElementChild!.getBoundingClientRect();
        return count.left < box.left - 0.5 || count.right > box.right + 0.5;
      }),
    );
    expect(outside).toHaveLength(0);
    // The whole count is still in the name.
    await expect(
      page.getByRole('radio', { name: 'Three 1234567' }),
    ).toBeAttached();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
});

test.describe('with a mouse and keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await expectCleanHydration(page, '/segmented');
  });

  const outline = (locator: Locator) =>
    locator.evaluate((element) => getComputedStyle(element).outlineStyle);

  test('a short count sits on the line of its label', async ({ page }) => {
    const wrapped = await page.locator('#short label').evaluateAll((labels) =>
      labels
        .filter((label) => {
          const text = label.querySelector('span')!.getBoundingClientRect();
          const count = label.lastElementChild!.getBoundingClientRect();
          return count.top >= text.bottom;
        })
        .map((label) => label.textContent),
    );
    expect(wrapped).toEqual([]);
  });

  test('the focused segment has a ring, also in a group with no choice', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Before' }).focus();
    await page.keyboard.press('Tab');
    await expect(
      page
        .getByRole('radio', { name: 'A' })
        .and(page.locator('#unselected input')),
    ).toBeFocused();
    expect(await outline(segment(page, 'unselected', 'A'))).toBe('solid');

    await page.keyboard.press('ArrowRight');
    expect(await outline(segment(page, 'unselected', 'B'))).toBe('solid');
    expect(await outline(segment(page, 'unselected', 'A'))).toBe('none');
  });

  test('in a disabled fieldset it looks disabled, with no hover or pressed look', async ({
    page,
  }) => {
    const option = segment(page, 'in-fieldset', 'B');
    const look = () =>
      option.evaluate((element) => {
        const css = getComputedStyle(element);
        return {
          cursor: css.cursor,
          color: css.color,
          background: css.backgroundColor,
        };
      });
    // The style is read at once, not after a transition.
    await page.addStyleTag({
      content: '* { transition: none !important; }',
    });
    const enabled = await look();

    await page.getByRole('button', { name: 'Toggle fieldset' }).click();
    await expect(page.locator('#in-fieldset input[value="b"]')).toBeDisabled();
    const disabled = await look();
    expect(disabled.cursor).toBe('not-allowed');
    expect(disabled.color).not.toBe(enabled.color);

    await option.hover();
    await page.mouse.down();
    expect(await look()).toEqual(disabled);
    await page.mouse.up();
  });
});
