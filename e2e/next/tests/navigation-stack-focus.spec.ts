import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('Tab from an iframe shows the view ring despite an earlier click in the parent', async ({
  page,
}) => {
  await expectCleanHydration(page, '/navigation-stack-focus');
  await page.locator('main').evaluate((main) => {
    const frame = document.createElement('iframe');
    // A text field takes focus on click in WebKit too.
    frame.srcdoc = '<input aria-label="Before the stack">';
    main.prepend(frame);
  });
  const view = page.locator('main [tabindex="0"]').first();
  await page.getByRole('button', { name: 'Open item' }).click();
  const field = page.frameLocator('iframe').getByRole('textbox');
  await field.click();

  await expect(field).toBeFocused();

  // The frame receives the keydown, so the parent still remembers a click.
  await page.keyboard.press('Tab');

  await expect(view).toBeFocused();
  await expect(view).toHaveCSS('outline-style', 'solid');
});

test('a nested view focused again after a tap has no ring until a key', async ({
  page,
}) => {
  // Safari on iOS does not focus a button on a tap. Do the same here, so
  // the views are focused by the stack, not by the tap.
  await page.addInitScript(() =>
    document.addEventListener('mousedown', (e) => e.preventDefault(), true),
  );
  await expectCleanHydration(page, '/navigation-stack-focus');
  await page.getByRole('button', { name: 'Open item' }).tap();
  const item = page
    .getByTestId('inner')
    .locator(':scope > :last-child > [tabindex]');

  await expect(item).toBeFocused();

  await item.getByRole('button', { name: 'Show preview' }).tap();
  const back = page.getByText('Back', { exact: true });
  await back.tap();

  await expect(back).toHaveCount(0);
  await expect(item).toBeFocused();
  await expect(item).toHaveCSS('outline-style', 'none');

  await page.keyboard.press('ArrowDown');

  await expect(item).toHaveCSS('outline-style', 'solid');

  // Tapping empty space leaves focus on this view.
  await item.tap();

  await expect(item).toBeFocused();
  await expect(item).toHaveCSS('outline-style', 'none');
});

test('a tap in a text puts the cursor there, when the page is kept still', async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const [key, value] of [
      ['vendor', 'Apple Computer, Inc.'],
      ['maxTouchPoints', 5],
    ] as const) {
      Object.defineProperty(Navigator.prototype, key, { get: () => value });
    }

    // Each time the field is asked for once more.
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (options) {
      if (options?.preventScroll && document.activeElement === this) {
        this.dataset.asked = `${Number(this.dataset.asked ?? 0) + 1}`;
      }
      focus.call(this, options);
    };
  });
  await expectCleanHydration(page, '/stack-history');
  await page.evaluate(() => window.stackHistory!.open('#item/a'));
  const field = page.getByRole('textbox', { name: 'Message' });
  const text = 'mmmm '.repeat(4);
  await field.evaluate((el: HTMLInputElement, value) => {
    el.value = value;
  }, text);
  const { height } = (await field.boundingBox())!;

  await field.tap({ position: { x: 60, y: height / 2 } });

  await expect(field).toBeFocused();
  // On `focus`, `focusin`, `mouseup` and `click`.
  await expect(field).toHaveAttribute('data-asked', '4');

  const cursor = await field.evaluate((el: HTMLInputElement) => [
    el.selectionStart!,
    el.selectionEnd!,
  ]);

  expect(cursor[0]).toBeGreaterThan(0);
  expect(cursor[0]).toBeLessThan(text.length);
  expect(cursor[1]).toBe(cursor[0]);
});
