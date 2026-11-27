import { getDarkTheme, themeLabel, themes, type ThemeKey } from './themes';

import {
  convertToDarkTheme,
  hexToRGBA,
  isDarkTheme,
  type Theme,
} from '../theme';

test('themeLabel turns a theme key into a name', () => {
  expect(themeLabel('tron-legacy')).toBe('Tron Legacy');
  expect(themeLabel('default')).toBe('Default');
  expect(themeLabel('retro-os')).toBe('Retro OS');
  expect(themeLabel('github')).toBe('GitHub');
  expect(themeLabel('lcars')).toBe('LCARS');
  expect(themeLabel('gameboy')).toBe('Game Boy');
  expect(themeLabel('seventies')).toBe('Groovy 70s');
  expect(themeLabel('ukiyo-e')).toBe('Ukiyo-e');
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

const newThemeKeys: ThemeKey[] = [
  'lcars',
  'gameboy',
  'arcade',
  'vaporwave',
  'frutiger-aero',
  'seventies',
  'memphis',
  'risograph',
  'bauhaus',
  'art-deco',
  'ukiyo-e',
  'broadsheet',
  'grimoire',
  'herbarium',
  'dieter',
  'notebook',
  'chalkboard',
  'acid',
  'abyss',
  'magma',
  'solarized',
];

test.each(newThemeKeys)(
  '%s has readable contrast across UI surfaces in light and dark',
  (key) => {
    const light: Theme = themes[key];
    const pairedDark = getDarkTheme(key);
    const variants: [string, Theme][] = [['light', light]];
    if (pairedDark) {
      expect(isDarkTheme(pairedDark)).toBe(true);
      variants.push(['paired-dark', pairedDark]);
    }

    for (const [mode, { tokens }] of variants) {
      const c = tokens.colors;
      const checks: [string, string, string, number][] = [
        ['primaryText on surface', c.primaryText, c.surface, 4.5],
        ['baseText on base', c.baseText, c.base, 4.5],
        ['onPrimary on primary', c.onPrimary, c.primary, 4.5],
        ['primary on surface', c.primary, c.surface, 4.5],
        ['onDanger on danger', c.onDanger, c.danger, 4.5],
        ['onSuccess on success', c.onSuccess, c.success, 4.5],
        ['onWarning on warning', c.onWarning, c.warning, 4.5],
        ['formsText on formsBackground', c.formsText, c.formsBackground, 4.5],
        [
          'primaryText on formsBackground',
          c.primaryText,
          c.formsBackground,
          4.5,
        ],
        [
          'formsTextPlaceholder on formsBackground',
          c.formsTextPlaceholder,
          c.formsBackground,
          4.0,
        ],
        ['gray[50] on surface', c.gray[50], c.surface, 4.5],
        ['linkText on surface', c.linkText, c.surface, 4.5],
        [
          'tooltipText on tooltipBackground',
          c.tooltipText,
          c.tooltipBackground,
          4.5,
        ],
        [
          'selection.text on selection.background',
          c.selection.text,
          c.selection.background,
          4.5,
        ],
      ];

      for (const [label, fg, bg, min] of checks) {
        expect(
          contrast(fg, bg),
          `${key} (${mode}): ${label} (${fg} on ${bg})`,
        ).toBeGreaterThanOrEqual(min);
      }
    }
  },
);
