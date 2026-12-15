import { expect, type Locator, test } from '@playwright/test';

import { storybookTheme } from './helpers';

function height(field: Locator) {
  return field.evaluate((el) => el.clientHeight);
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
  });
}
