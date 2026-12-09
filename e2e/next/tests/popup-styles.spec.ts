// A popup in a ThemeScope gets the scope's class. Its own styles must still
// win, whatever the order of the rules in the published CSS. jsdom can not
// see this.
import { expect, test, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/popup-styles');
});

const tooltipLook = async (page: Page, name: string) => {
  await page.getByRole('button', { name }).hover();
  const tooltip = page.getByRole('tooltip', { name });
  await expect(tooltip).toBeVisible();
  const look = await tooltip.evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.color, css.fontSize];
  });
  return look;
};

test('a Tooltip in a ThemeScope keeps the tooltip look', async ({ page }) => {
  expect(await tooltipLook(page, 'Inside')).toEqual(
    await tooltipLook(page, 'Outside'),
  );
});
