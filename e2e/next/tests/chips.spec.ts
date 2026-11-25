// The published CSS of `variant="chips"`. jsdom can not see this.
import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectCleanHydration } from './helpers';

const chip = (page: Page, group: string, label: string) =>
  page.locator(`#${group} label`, { hasText: label });

const look = (locator: Locator) =>
  locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.borderTopColor, css.color];
  });

test.beforeEach(async ({ page }) => {
  await expectCleanHydration(page, '/chips');
});

for (const group of ['radios', 'checkboxes']) {
  test(`${group}: an error shows on open chips only`, async ({ page }) => {
    const before = (label: string) => look(chip(page, group, label));
    const after = (label: string) => look(chip(page, `${group}-error`, label));

    expect(await after('Open')).not.toEqual(await before('Open'));
    expect(await after('Checked')).toEqual(await before('Checked'));
    expect(await after('Disabled')).toEqual(await before('Disabled'));
  });

  test(`${group}: a checked chip looks the same on hover with an error`, async ({
    page,
  }) => {
    const hovered = async (id: string) => {
      const element = chip(page, id, 'Checked');
      await element.hover();
      await settled(element);
      return look(element);
    };

    expect(await hovered(`${group}-error`)).toEqual(await hovered(group));
  });
}

test('a checked chip keeps its text and background on hover', async ({
  page,
}) => {
  // Another background could make the text hard to read.
  for (const group of ['radios', 'checkboxes']) {
    const element = chip(page, group, 'Checked');
    const [background, , text] = await look(element);
    await element.hover();
    await settled(element);
    const hovered = await look(element);
    expect([hovered[0], hovered[2]]).toEqual([background, text]);
  }
});

test('a chip keeps its error look on hover', async ({ page }) => {
  for (const [group, label] of [
    ['radios-error', 'Open'],
    ['checkboxes-error', 'Open'],
    ['checkboxes', 'Own error'],
  ]) {
    const element = chip(page, group, label);
    const before = await look(element);
    await element.hover();
    await settled(element);
    expect(await look(element)).toEqual(before);
  }
});

test.describe('forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });

  for (const group of ['pick-one', 'pick-many']) {
    test(`${group}: the background shows what is checked`, async ({ page }) => {
      const background = async (label: string) => {
        const element = chip(page, group, label);
        await settled(element);
        return (await look(element))[0];
      };
      const checked = await background('A');
      const open = await background('B');
      expect(checked).not.toEqual(open);

      await chip(page, group, 'B').click();
      if (group === 'pick-many') {
        await chip(page, group, 'A').click();
      }
      // Move the mouse and focus away.
      await page.mouse.move(0, 0);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      expect(await background('A')).toEqual(open);
      expect(await background('B')).toEqual(checked);
    });
  }
});

/** Waits for the CSS transitions of the hover style. */
function settled(locator: Locator) {
  return locator.evaluate(async (element) => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(
      element.getAnimations().map((animation) => animation.finished),
    );
  });
}
