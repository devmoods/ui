import { expect, type Locator, test } from '@playwright/test';

import { storybookTheme } from './helpers';

function luminance(color: number[]) {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Reads the rendered sRGB colors of an option label (background, text,
// inset stroke if any, and the surface behind it) after its CSS transitions
// have finished.
function optionColors(label: Locator) {
  return label.evaluate(async (node) => {
    await Promise.allSettled(
      node.getAnimations().map((animation) => animation.finished),
    );
    const context = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    })!;
    const paint = (...layers: string[]) => {
      context.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    let parent = node.parentElement;
    let behind = 'white';

    while (parent) {
      const color = getComputedStyle(parent).backgroundColor;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      if (context.getImageData(0, 0, 1, 1).data[3] > 0) {
        behind = color;
        break;
      }
      parent = parent.parentElement;
    }
    const style = getComputedStyle(node);
    // SegmentedControl paints the track on the group's ::before.
    const track = getComputedStyle(
      node.parentElement!,
      '::before',
    ).backgroundColor;
    const hasShadow = style.boxShadow !== 'none';
    const strokeColor = hasShadow
      ? style.boxShadow.replace(/\s+-?\d+(?:\.\d+)?px\b.*$/, '').trim()
      : null;
    return {
      behind: paint('white', behind, track),
      background: paint('white', behind, track, style.backgroundColor),
      text: paint('white', behind, track, style.backgroundColor, style.color),
      stroke: strokeColor ? paint('white', behind, strokeColor) : null,
      boxShadow: style.boxShadow,
    };
  });
}

async function chooseAndCheckContrast(group: Locator, choice: string) {
  const radio = group.getByRole('radio', { name: choice, exact: true });
  const label = group.locator('label').filter({ hasText: choice });

  await label.click();
  await radio.blur();

  await expect(radio).toBeChecked();
  await expect(radio).not.toBeFocused();
  await expect(label).toBeVisible();

  const selected = await optionColors(label);

  expect(contrast(selected.background, selected.behind)).toBeGreaterThanOrEqual(
    3,
  );
  expect(contrast(selected.text, selected.background)).toBeGreaterThanOrEqual(
    4.5,
  );
}

for (const [story, name, choice] of [
  ['Modal', 'Side', 'Left'],
  ['Popover', 'Speed unit', 'km/h'],
]) {
  test(`${name} shows the new selection after focus leaves`, async ({
    page,
  }) => {
    await storybookTheme('default', 'light')(page);
    await page.goto(`/components/${story}`);
    if (story === 'Popover') {
      await page
        .locator('main')
        .getByRole('button', { name: 'Settings', exact: true })
        .click();
    }

    const group = page.getByRole('radiogroup', { name, exact: true });

    await chooseAndCheckContrast(group, choice);
  });
}

// A bright primary can be too close to the track (Bubblegum) or to the
// selected label (Anthropic). Avatar has both segments and wrapping chips.
for (const theme of ['bubblegum', 'anthropic']) {
  test(`playground selections are distinct and readable in ${theme}`, async ({
    page,
  }) => {
    await storybookTheme(theme, 'light')(page);
    await page.goto('/components/Avatar');

    await chooseAndCheckContrast(
      page.getByRole('radiogroup', { name: 'Size' }),
      '80',
    );
    await chooseAndCheckContrast(
      page.getByRole('radiogroup', { name: 'Name' }),
      'No name',
    );
  });
}

// Icon-only toggle groups (such as LayoutPicker in the Storybook header) ignore
// font-weight and share the same icon color. The inset stroke must keep >= 3:1
// contrast against the surroundings even when focus is elsewhere and the other
// option is hovered, and must follow the selection.
for (const [name, theme, scheme] of [
  ['default light', 'default', 'light'],
  ['GitHub dark', 'github', 'dark'],
] as const) {
  test(`icon-only toggleGroup keeps a >= 3:1 selection marker with hover in ${name}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Desktop header shows the icon-only LayoutPicker.');

    await storybookTheme(theme, scheme)(page);
    await page.goto('/components/Button');

    const group = page.getByRole('radiogroup', { name: 'Layout' });

    await expect(group).toBeVisible();

    const phoneLabel = group
      .getByRole('radio', { name: 'Phone layout' })
      .locator('xpath=ancestor::label[1]');
    const desktopLabel = group
      .getByRole('radio', { name: 'Desktop layout' })
      .locator('xpath=ancestor::label[1]');

    // Move focus away from the picker and hover the unchecked option.
    await page.locator('main h1').first().click();
    await phoneLabel.hover();

    const desktopChecked = await optionColors(desktopLabel);
    const phoneUnchecked = await optionColors(phoneLabel);

    expect(desktopChecked.stroke).not.toBeNull();
    expect(phoneUnchecked.stroke).toBeNull();
    expect(
      contrast(desktopChecked.stroke!, desktopChecked.behind),
    ).toBeGreaterThanOrEqual(3);

    // Switch selection to Phone layout, move focus away, and hover Desktop.
    await phoneLabel.click();

    await expect(
      group.getByRole('radio', { name: 'Phone layout' }),
    ).toBeChecked();

    await page.locator('main h1').first().click();
    await desktopLabel.hover();

    const phoneChecked = await optionColors(phoneLabel);
    const desktopUnchecked = await optionColors(desktopLabel);

    expect(phoneChecked.stroke).not.toBeNull();
    expect(desktopUnchecked.stroke).toBeNull();
    expect(
      contrast(phoneChecked.stroke!, phoneChecked.behind),
    ).toBeGreaterThanOrEqual(3);
  });
}

// In Blueprint the pressed tint over the track can bring unchecked
// segment text below 4.5:1 before the click selects it.
for (const [story, name, choice, checked] of [
  ['RadioGroup', 'Units', 'km', true],
  ['Button', 'Intent', 'Danger', false],
  ['Modal', 'Side', 'Left', false],
] as const) {
  test(`pressing ${choice} in ${story} keeps >= 4.5:1 text contrast in Blueprint light`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Pointer-down hold check uses a mouse.');

    await storybookTheme('blueprint', 'light')(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`/components/${story}`);
    const group = page.getByRole('radiogroup', { name, exact: true });
    const radio = group.getByRole('radio', { name: choice, exact: true });
    const label = radio.locator('xpath=ancestor::label[1]');

    await label.hover();
    await page.mouse.down();
    try {
      await expect(radio).toBeChecked({ checked });
      expect(await label.evaluate((node) => node.matches(':active'))).toBe(
        true,
      );

      const pressed = await optionColors(label);

      expect(contrast(pressed.text, pressed.background)).toBeGreaterThanOrEqual(
        4.5,
      );
    } finally {
      await page.mouse.up();
    }
  });
}

// In Windows forced colors mode, keyboard focus on a checked toggleGroup
// option must use the system CanvasText color rather than the theme's own
// focusRing color (e.g. Wall Street's yellow on white).
test.describe('forced colors keyboard focus', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });

  test('a checked toggleGroup option uses CanvasText for its focus ring in Wall Street', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Keyboard tab focus check runs on desktop.');

    await storybookTheme('wall-street', 'light')(page);
    await page.goto('/components/RadioGroup');

    const group = page.getByRole('radiogroup', { name: 'Units' });
    const checkedRadio = group.getByRole('radio', { name: 'km' });
    const checkedLabel = checkedRadio.locator('xpath=ancestor::label[1]');
    await checkedLabel.scrollIntoViewIfNeeded();

    // Focus the button right before the toggleGroup, then Tab into the checked
    // radio so :focus-visible matches as it does for keyboard users.
    await group.locator('xpath=preceding::button[1]').focus();
    await page.keyboard.press('Tab');

    await expect(checkedRadio).toBeFocused();

    const { outlineColor, outlineStyle, canvasText } =
      await checkedLabel.evaluate((label) => {
        const probe = document.createElement('span');
        probe.style.color = 'CanvasText';
        document.body.append(probe);
        const probeColor = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(label);
        return {
          outlineColor: style.outlineColor,
          outlineStyle: style.outlineStyle,
          canvasText: probeColor,
        };
      });

    expect(outlineStyle).toBe('solid');
    expect(outlineColor).toBe(canvasText);
  });
});
