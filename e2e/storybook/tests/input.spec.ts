import { expect, type Locator, type Page, test } from '@playwright/test';

import { storybookTheme } from './helpers';

function height(field: Locator) {
  return field.evaluate((el) => el.clientHeight);
}

// Drags the bottom end corner of a field, where the resize handle is.
async function dragCorner(
  page: Page,
  box: { x: number; y: number; width: number; height: number },
  distance: number,
) {
  const x = box.x + box.width - 5;
  const y = box.y + box.height - 5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + distance, { steps: 6 });
  await page.mouse.up();
}

for (const sizing of ['native', 'fallback']) {
  test.describe(`autoGrow with ${sizing} sizing`, () => {
    test.beforeEach(async ({ page }) => {
      await storybookTheme('default', 'light')(page);
      if (sizing === 'fallback') {
        // Give Chromium the layout of a browser that ignores field-sizing.
        await page.addInitScript(() => {
          document.addEventListener(
            'readystatechange',
            () => {
              const style = document.createElement('style');
              style.textContent = 'textarea { field-sizing: fixed !important }';
              document.head.append(style);
            },
            { once: true },
          );
        });
      }
      await page.goto('/components/Input');
      // The web font changes the caret height. When it loads after the
      // field has scrolled, Chromium keeps the old scroll position.
      await page.evaluate(() => document.fonts.ready);
      const reply = page.getByRole('textbox', { name: 'Reply' });

      await expect(reply).toHaveCSS(
        'field-sizing',
        sizing === 'native' ? 'content' : 'fixed',
      );
    });

    test('a reply grows from one row, scrolls at 8rem and shrinks on reset', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      const { row, padding, cap } = await reply.evaluate((el) => {
        const css = getComputedStyle(el);
        return {
          row: parseFloat(css.lineHeight),
          padding: parseFloat(css.paddingTop) + parseFloat(css.paddingBottom),
          cap:
            8 * parseFloat(getComputedStyle(document.documentElement).fontSize),
        };
      });
      const initial = padding + row;

      expect(await height(reply)).toBe(initial);

      await reply.click();
      await reply.pressSequentially('Hi');

      expect(await reply.evaluate((el) => el.scrollHeight)).toBe(initial);

      await reply.press('Enter');

      expect(await height(reply)).toBe(initial + row);

      await reply.press('Backspace');

      expect(await height(reply)).toBe(initial);

      // A multiline insertion in one input event, as with paste.
      await page.keyboard.insertText('\nThanks!'.repeat(20));

      expect(await height(reply)).toBe(cap);

      await reply.press('Enter');
      await reply.pressSequentially('End');

      await expect(reply).toBeFocused();
      expect(await reply.evaluate((el) => el.scrollHeight)).toBeGreaterThan(
        cap,
      );
      // The bottom padding can be off screen, but the last line must fit.
      await expect
        .poll(() =>
          reply.evaluate(
            (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
          ),
        )
        .toBeLessThanOrEqual(padding / 2 + 1);

      await page.getByRole('button', { name: 'Clear reply' }).click();

      await expect(reply).toHaveValue('');
      await expect.poll(() => height(reply)).toBe(initial);
    });

    test('a controlled brief follows its value up to half the screen', async ({
      page,
    }) => {
      const brief = page.getByRole('textbox', { name: 'Project brief' });
      const initial = await height(brief);
      await page.getByRole('button', { name: 'Insert template' }).click();

      expect(await height(brief)).toBeGreaterThan(initial);

      await brief.fill('Line\n'.repeat(40));

      expect(await height(brief)).toBe(page.viewportSize()!.height / 2);

      await page.getByRole('button', { name: 'Clear brief' }).click();

      expect(await height(brief)).toBe(initial);
    });

    test('a 64px limit takes precedence over four rows', async ({ page }) => {
      const brief = page.getByRole('textbox', { name: 'Project brief' });
      const viewport = page.viewportSize()!;
      await brief.fill('Line\n'.repeat(12));
      // The default cap follows the viewport, even when it becomes
      // shorter than the field's starting rows.
      await page.setViewportSize({ ...viewport, height: 128 });

      await expect.poll(() => height(brief)).toBe(64);
      expect(await brief.evaluate((el) => el.scrollHeight)).toBeGreaterThan(64);

      await page.setViewportSize(viewport);

      await expect.poll(() => height(brief)).toBeGreaterThan(64);
    });

    test('three lines still fit when the typography scale changes at a fixed width', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      await reply.fill('One\nTwo\nThree');
      const initial = await height(reply);
      const width = await reply.evaluate((el) => el.clientWidth);
      await reply.evaluate((el) =>
        el.style.setProperty('--typography-scale', String(32 / 22)),
      );

      await expect
        .poll(() =>
          reply.evaluate((el) => ({
            height: el.clientHeight,
            content: el.scrollHeight,
          })),
        )
        .toEqual({ height: 116, content: 116 });
      expect(await reply.evaluate((el) => el.clientWidth)).toBe(width);

      await reply.evaluate((el) =>
        el.style.removeProperty('--typography-scale'),
      );

      await expect.poll(() => height(reply)).toBe(initial);
    });

    test('the same text reflows when only the available width changes', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      await reply.fill('Please leave it by the back door.');
      const wide = await height(reply);
      await reply.evaluate((el) => {
        el.style.width = '120px';
      });

      await expect.poll(() => height(reply)).toBeGreaterThan(wide);

      await reply.evaluate((el) => {
        el.style.width = '';
      });

      await expect.poll(() => height(reply)).toBe(wide);
    });

    test('a capped reply shrinks when smaller type wraps onto fewer lines', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      await reply.evaluate((el) => {
        el.style.width = '200px';
        el.style.setProperty('--typography-scale', '1.5');
      });
      await reply.fill('hello '.repeat(16));

      await expect.poll(() => height(reply)).toBe(128);

      // Let the field settle at its cap before changing typography.
      await reply.click();

      expect(await reply.evaluate((el) => el.scrollHeight)).toBeGreaterThan(
        128,
      );

      await reply.evaluate((el) =>
        el.style.setProperty('--typography-scale', '0.9'),
      );

      await expect.poll(() => height(reply)).toBeLessThan(128);
      expect(
        await reply.evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBe(0);
    });

    test('normal line height fits four lines without scrolling', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      await page.addStyleTag({
        content: '.customReply { line-height: normal }',
      });
      await reply.evaluate((el) => el.classList.add('customReply'));

      await expect(reply).toHaveCSS('line-height', 'normal');

      await reply.fill('One\nTwo\nThree\nFour');

      await expect
        .poll(() => reply.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBe(0);
      expect(await height(reply)).toBeLessThan(128);
    });

    test('an empty reply follows changes to the placeholder', async ({
      page,
    }) => {
      const reply = page.getByRole('textbox', { name: 'Reply' });
      await reply.evaluate((el) => {
        el.style.width = '150px';
      });
      await reply.scrollIntoViewIfNeeded();
      const initial = await height(reply);
      await reply.evaluate((el) =>
        el.setAttribute(
          'placeholder',
          'Write a reply to the customer with details of the order and when it will be delivered.',
        ),
      );

      await expect.poll(() => height(reply)).toBe(128);

      await reply.evaluate((el) => el.setAttribute('placeholder', 'Reply'));

      await expect.poll(() => height(reply)).toBe(initial);
    });

    test('a growing field has no resize handle to drag', async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'Desktop resize handle');

      const reply = page.getByRole('textbox', { name: 'Reply' });
      await reply.scrollIntoViewIfNeeded();
      const box = (await reply.boundingBox())!;
      await dragCorner(page, box, 58);
      await reply.scrollIntoViewIfNeeded();

      expect(await height(reply)).toBeCloseTo(box.height, 0);
    });
  });
}

test('dragging the resize handle of a plain text area keeps the chosen height', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Touch screens have no resize handle');

  await storybookTheme('default', 'light')(page);
  await page.goto('/components/Input');
  const message = page.getByRole('textbox', { name: 'Message' });
  await message.scrollIntoViewIfNeeded();
  const box = (await message.boundingBox())!;
  await dragCorner(page, box, 58);
  await message.scrollIntoViewIfNeeded();

  expect(await height(message)).toBeCloseTo(box.height + 58, 0);
});
