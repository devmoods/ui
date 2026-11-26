import { getDarkTheme, themeLabel, themes, type ThemeKey } from './themes';

import { convertToDarkTheme, hexToRGBA, type Theme } from '../theme';

test('themeLabel turns a theme key into a name', () => {
  expect(themeLabel('tron-legacy')).toBe('Tron Legacy');
  expect(themeLabel('default')).toBe('Default');
  expect(themeLabel('retro-os')).toBe('Retro OS');
  expect(themeLabel('github')).toBe('GitHub');
});

function contrast(a: string, b: string) {
  const [x, y] = [a, b].map((color) => {
    const [red, green, blue] = hexToRGBA(color)
      .slice(0, 3)
      .map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test.each(Object.keys(themes) as ThemeKey[])(
  'danger text is readable in %s, light and dark',
  (key) => {
    const light: Theme = themes[key];
    const dark = getDarkTheme(key) ?? convertToDarkTheme(light);

    for (const { tokens } of [light, dark, convertToDarkTheme(light)]) {
      const { dangerText, surface } = tokens.colors;
      expect(contrast(dangerText, surface)).toBeGreaterThanOrEqual(4.5);
    }
  },
);
