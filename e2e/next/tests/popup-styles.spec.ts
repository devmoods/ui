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

// The Popover content scrolls, but the list of a Combobox in it is fixed to
// the popover's transformed wrapper, outside the scroll box. So the list can
// hang out below the popover and is not cut off.
test('the list of a Combobox in a Popover is not cut off', async ({ page }) => {
  await page.getByRole('button', { name: 'Filter' }).click();
  const popover = page.getByRole('dialog', { name: 'Filter' });
  await popover.getByRole('combobox', { name: 'City' }).fill('o');
  const last = page.getByRole('option', { name: 'Bodø' });

  await expect(last).toBeVisible();

  const box = (await popover.boundingBox())!;

  expect((await last.boundingBox())!.y).toBeGreaterThan(box.y + box.height);

  // What is at the option's place on the screen. Not `click()`, which would
  // first scroll a cut off option into view.
  const isOnTop = await last.evaluate((option) => {
    const { x, y, width, height } = option.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return !!hit && option.contains(hit);
  });

  expect(isOnTop).toBe(true);
});
