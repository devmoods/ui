import { type Page, expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test('an unlimited field starts at four rows and can grow past half the screen', async ({
  page,
}) => {
  await expectCleanHydration(page, '/kitchen');
  const notes = page.getByRole('textbox', { name: 'Full notes' });
  const fourRows = await notes.evaluate((el) => {
    const css = getComputedStyle(el);
    return (
      4 * parseFloat(css.lineHeight) +
      parseFloat(css.paddingTop) +
      parseFloat(css.paddingBottom)
    );
  });

  expect(await notes.evaluate((el) => el.clientHeight)).toBe(fourRows);

  await notes.fill('Note\n'.repeat(40));

  expect(await notes.evaluate((el) => el.clientHeight)).toBeGreaterThan(
    page.viewportSize()!.height / 2,
  );
});

const resize = (page: Page, name: string) =>
  page
    .getByRole('textbox', { name })
    .evaluate((el) => getComputedStyle(el).resize);

test('a field that grows has no resize handle, a plain one does', async ({
  page,
}) => {
  await expectCleanHydration(page, '/kitchen');

  expect(await resize(page, 'Full notes')).toBe('none');
  expect(await resize(page, 'Reply')).toBe('none');
  expect(await resize(page, 'Plain notes')).toBe('vertical');
});

test.describe('on a touch screen', () => {
  test.skip(
    ({ browserName }) => browserName === 'firefox',
    'Firefox has no mobile emulation',
  );

  test.use({ hasTouch: true, isMobile: true });

  test('no field has a resize handle', async ({ page }) => {
    await expectCleanHydration(page, '/kitchen');

    expect(
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    ).toBe(true);
    expect(await resize(page, 'Plain notes')).toBe('none');
  });
});

test('the fallback keeps the caret visible when editing either end of a long reply', async ({
  page,
}) => {
  await expectCleanHydration(page, '/kitchen');
  const reply = page.getByRole('textbox', { name: 'Reply' });
  const line = await reply.evaluate((el) =>
    parseFloat(getComputedStyle(el).lineHeight),
  );
  const below = () =>
    reply.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  await reply.fill('Start');
  for (let i = 0; i < 12; i++) {
    await reply.press('Enter');
    await reply.press('x');
  }

  expect(await reply.evaluate((el) => el.scrollHeight)).toBeGreaterThan(128);
  await expect.poll(below).toBeLessThan(line);

  await reply.evaluate((field: HTMLTextAreaElement) => {
    field.setSelectionRange(0, 0);
    field.scrollTop = 0;
  });
  await reply.press('a');

  await expect(reply).toHaveValue(/^aStart/);
  expect(await reply.evaluate((el) => el.scrollTop)).toBeLessThan(line);

  // Exercise a real paste. WebKit's insertText command leaves even a
  // plain textarea scrolled to the top.
  await reply.selectText();
  await page.keyboard.press('ControlOrMeta+x');

  await expect(reply).toHaveValue('');

  await page.keyboard.press('ControlOrMeta+v');

  await expect(reply).toHaveValue(`aStart${'\nx'.repeat(12)}`);
  await expect.poll(below).toBeLessThan(line);
});

// WebKit and Firefox can clamp the scroll position to the shorter page
// if the textarea collapses even for the duration of a layout read.
for (const container of ['page', 'panel']) {
  test(`typing in a capped reply at the bottom keeps the ${container} in place`, async ({
    page,
  }) => {
    await expectCleanHydration(page, '/kitchen');
    const reply = page.getByRole('textbox', { name: 'Reply' });
    if (container === 'panel') {
      await page.addStyleTag({ content: 'main { overflow: auto }' });
    }
    const text = 'Line\n'.repeat(12);
    await reply.fill(text);
    const scroller = page.locator(container === 'page' ? 'html' : 'main');
    const before = await scroller.evaluate((el) => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'instant' });
      return el.scrollTop;
    });

    expect(before).toBeGreaterThan(0);

    await reply.press('Enter');

    await expect(reply).toHaveValue(`${text}\n`);
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(before);
  });
}
