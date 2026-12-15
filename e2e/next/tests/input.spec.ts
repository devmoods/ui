import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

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
