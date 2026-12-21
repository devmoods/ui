// What a finger can hit on a phone. jsdom has no layout.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/touch-sizes');

  expect(
    await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
  ).toBe(true);
});

// A finger 21px from the middle, in each direction, still hits it. Like
// the tap target test in e2e/storybook/tests/touch.spec.ts.
const hitsAround = (target: Locator) =>
  target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const misses = [
      ['up', x, y - 21],
      ['down', x, y + 21],
      ['left', x - 21, y],
      ['right', x + 21, y],
    ].filter(([, px, py]) => {
      const hit = document.elementFromPoint(px as number, py as number);
      return !hit || !(element === hit || element.contains(hit));
    });
    return misses.map(([side]) => side);
  });

test('a Button with a responsive size is medium on a touch screen', async ({
  page,
}) => {
  const button = page.getByRole('button', { name: 'Responsive', exact: true });

  // The phone step is small, but medium on a touch screen.
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  expect(await hitsAround(button)).toEqual([]);
});

test('a Button of size m in a dense theme is 44px high', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Dense' });

  // Lines are laid out in 1/64px, so 44px can come out a hair less.
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  expect(await hitsAround(button)).toEqual([]);
});

// Taps 1px inside the edges of two stacked buttons that face each other,
// and returns the click handlers that ran.
async function tapFacingEdges(page: Page, first: string, second: string) {
  const top = page.getByRole('button', { name: first, exact: true });
  const bottom = page.getByRole('button', { name: second, exact: true });
  await top.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const a = (await top.boundingBox())!;
  const b = (await bottom.boundingBox())!;
  await page.touchscreen.tap(a.x + a.width / 2, a.y + a.height - 1);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + 1);
  return page.locator('#clicks').textContent();
}

test('stacked dense buttons each get the taps on them', async ({ page }) => {
  expect(await tapFacingEdges(page, 'Save', 'Delete')).toBe('Save,Delete');
});

test('stacked responsive buttons in a dense theme each get the taps on them', async ({
  page,
}) => {
  // The phone step is small, but on a touch screen it takes 44px, so the
  // buttons do not share a tap area.
  for (const name of ['Edit', 'Remove']) {
    const button = page.getByRole('button', { name, exact: true });

    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
  }

  expect(await tapFacingEdges(page, 'Edit', 'Remove')).toBe('Edit,Remove');
});

test('outlined buttons have a 44px tap area in a theme without borders', async ({
  page,
}) => {
  const small = page.getByRole('button', { name: 'Small outlined' });

  expect((await small.boundingBox())!.height).toBeLessThan(44);
  expect(await hitsAround(small)).toEqual([]);

  const medium = page.getByRole('button', { name: 'Outlined', exact: true });

  expect((await medium.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
});

// The boxes between `inner` and `outer` that cut off part of `inner`.
const cutBy = (outer: Locator, inner: string) =>
  outer.evaluate((element, selector) => {
    const target = element.querySelector(selector)!;
    const box = target.getBoundingClientRect();
    const cuts: string[] = [];

    for (
      let parent = target.parentElement;
      parent && element.contains(parent);
      parent = parent.parentElement
    ) {
      if (getComputedStyle(parent).overflow === 'visible') {
        continue;
      }
      const clip = parent.getBoundingClientRect();
      if (
        box.top < clip.top - 0.5 ||
        box.right > clip.right + 0.5 ||
        box.bottom > clip.bottom + 0.5 ||
        box.left < clip.left - 0.5
      ) {
        cuts.push(parent.tagName);
      }
    }
    return cuts;
  }, inner);

// The phone, and a wide screen where responsive sizes take another step.
for (const width of [390, 1280]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test('a Button does not cut off a NotificationBadge in it', async ({
      page,
    }) => {
      for (const kind of ['plain', 'responsive', 'large']) {
        for (const [name, count] of [
          [`Notifications, 4 unread (${kind})`, '4'],
          [`Messages, 9+ unread (${kind})`, '9+'],
        ]) {
          const button = page.getByRole('button', { name, exact: true });

          await expect(button).toContainText(count);

          // The badge is the element with the count.
          const badge = button.getByText(count, { exact: true });
          const id = await badge.evaluate((el) => {
            el.id ||= `badge-${Math.random().toString(36).slice(2)}`;
            return el.id;
          });

          expect(await cutBy(button, `#${id}`), name).toEqual([]);
        }
      }
    });

    test('a Button cuts a long label inside itself', async ({ page }) => {
      const buttons = page.locator('#long-labels').getByRole('button');

      await expect(buttons).toHaveCount(3);

      for (const button of await buttons.all()) {
        const box = (await button.boundingBox())!;

        expect(box.width).toBeLessThanOrEqual(120);

        // The text is wider than the button, and a box inside the button,
        // or the button itself, cuts it at the edge of the button.
        const shown = await button.evaluate((element) => {
          const { left, right } = element.getBoundingClientRect();
          const text = [...element.querySelectorAll('*')].find((child) =>
            [...child.childNodes].some(
              (node) => node.nodeType === Node.TEXT_NODE,
            ),
          )!;
          const range = document.createRange();
          range.selectNodeContents(text);
          const textRight = Math.max(
            ...[...range.getClientRects()].map((rect) => rect.right),
          );
          let clipRight = Infinity;

          for (
            let parent: Element | null = text;
            parent && (parent === element || element.contains(parent));
            parent = parent.parentElement
          ) {
            if (getComputedStyle(parent).overflow !== 'visible') {
              clipRight = Math.min(
                clipRight,
                parent.getBoundingClientRect().right,
              );
            }
          }
          return {
            overflows: textRight > right,
            shownRight: Math.min(textRight, clipRight) - left,
            width: right - left,
          };
        });

        expect(shown.overflows).toBe(true);
        expect(shown.shownRight).toBeLessThanOrEqual(shown.width + 0.5);

        if (width === 390) {
          expect(await hitsAround(button)).toEqual([]);
        }
      }
    });
  });
}

test('fields in a dense theme are 44px high, and the same height', async ({
  page,
}) => {
  const fields = page.locator('#dense-fields');
  const heights = await Promise.all(
    [
      fields.getByRole('textbox', { name: 'Dense name' }).locator('..'),
      fields.getByRole('combobox', { name: 'Dense size' }),
      fields.getByRole('combobox', { name: 'Dense fruit' }),
    ].map(async (field) => (await field.boundingBox())!.height),
  );

  // Lines are laid out in 1/64px, so 44px can come out a hair less.
  expect(heights[0]).toBeGreaterThanOrEqual(43.9);
  expect(heights[1]).toBe(heights[0]);
  expect(heights[2]).toBe(heights[0]);
});

test.describe('on a 320px phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const [id, expected] of [
    ['calendar-card', /^\d+$/],
    ['range-calendar-card', /^\d+-\d+$/],
  ] as const) {
    test(`a calendar in a Card shows and takes taps on every day (${id})`, async ({
      page,
    }) => {
      const card = page.locator(`#${id}`);
      const week = card
        .getByRole('row')
        .filter({ has: page.getByRole('gridcell') })
        .nth(2);
      const days = week.getByRole('gridcell');

      await expect(days).toHaveCount(7);

      const cardBox = (await card.boundingBox())!;

      for (const index of [0, 6]) {
        const box = (await days.nth(index).boundingBox())!;

        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(cardBox.x);
        expect(box.x + box.width).toBeLessThanOrEqual(
          cardBox.x + cardBox.width,
        );
      }
      await days.nth(0).tap();
      await days.nth(6).tap();

      await expect(card.locator('output')).toHaveText(expected);
      // The page does not scroll sideways.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  }
});

test('the buttons of a TimePicker have a 44px tap area', async ({ page }) => {
  await page.getByRole('button', { name: 'Choose time' }).tap();
  const dialog = page.getByRole('dialog');

  await expect(dialog).toBeVisible();

  for (const name of ['Clear', 'Now', 'OK']) {
    const button = dialog.getByRole('button', { name, exact: true });

    expect(await hitsAround(button), name).toEqual([]);
  }
});

test('a plain ListGroupItem keeps a LinkOverlay in its row', async ({
  page,
}) => {
  const link = page.getByRole('link', { name: 'Order 1' });
  const row = link.locator('xpath=ancestor::li[1]');

  expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  // A row with only text keeps its own height.
  const plain = page.getByText('Order 2');

  // Order 2 sits between two rows, so no padding of the Card is in it.
  expect((await plain.boundingBox())!.height).toBeLessThan(44);

  // The next row and the title of the card are not part of the link.
  const isLink = (target: Locator) =>
    target.evaluate((element) => {
      element.scrollIntoView({ block: 'center' });
      const { x, y, width, height } = element.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width / 2, y + height / 2);
      return !!hit?.closest('a[href="#order-1"]');
    });

  expect(await isLink(row)).toBe(true);
  expect(await isLink(page.getByText('Order 2'))).toBe(false);
  expect(await isLink(page.getByRole('heading', { name: 'Orders' }))).toBe(
    false,
  );
});

test('a ListGroupItem with a field, or that is a link, is 44px high', async ({
  page,
}) => {
  const rows = page.locator('#tappable-rows > *');

  await expect(rows).toHaveCount(2);

  for (const row of await rows.all()) {
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('stacked small SegmentedControls in a dense theme do not share taps', async ({
  page,
}) => {
  const groups = page.locator('#stacked-segments [role="radiogroup"]');
  const hit = await groups.first().evaluate((first) => {
    first.scrollIntoView({ block: 'center' });
    const second = first.parentElement!.querySelectorAll(
      '[role="radiogroup"]',
    )[1];
    const center = (el: Element) => {
      const rect = el.querySelector('label')!.getBoundingClientRect();
      return [rect.left + rect.width / 2, rect.top + rect.height / 2];
    };

    const owner = (x: number, y: number) =>
      document
        .elementFromPoint(x, y)
        ?.closest('[role="radiogroup"]')
        ?.getAttribute('aria-label');
    const [x1, y1] = center(first);
    const [x2, y2] = center(second);
    // A finger 21px off the middle of a segment, toward the other control.
    return { below: owner(x1, y1 + 21), above: owner(x2, y2 - 21) };
  });

  expect(hit).toEqual({ below: 'Period', above: 'Sort' });

  // A tap in the gap changes only the control it is closest to.
  const day = page.getByRole('radio', { name: 'Week' });
  const box = (await day.locator('..').boundingBox())!;
  await page.touchscreen.tap(
    box.x + box.width / 2,
    box.y + box.height / 2 + 20,
  );

  await expect(day).toBeChecked();
  await expect(page.getByRole('radio', { name: 'New' })).toBeChecked();
});

test('long counts stay inside their segments and are read in full', async ({
  page,
}) => {
  const control = page.getByRole('radiogroup', { name: 'Big counts' });
  await control.scrollIntoViewIfNeeded();
  const overflow = await control.evaluate((group) =>
    [...group.querySelectorAll('label')].flatMap((segment) => {
      const outer = segment.getBoundingClientRect();
      return [...segment.querySelectorAll('span')]
        .map((part) => part.getBoundingClientRect())
        .filter(
          (inner) =>
            inner.left < outer.left - 0.5 || inner.right > outer.right + 0.5,
        )
        .map(() => segment.textContent);
    }),
  );

  expect(overflow).toEqual([]);
  await expect(page.getByRole('radio', { name: 'C 12345678' })).toBeAttached();
});
