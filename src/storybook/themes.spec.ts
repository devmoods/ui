import path from 'node:path';

import { compile } from 'sass';

import { presetThemeKeys } from './theme-presets';
import { getDarkTheme, themeLabel, themes, type ThemeKey } from './themes';

import {
  convertToDarkTheme,
  hexToRGBA,
  isDarkTheme,
  RGBAToHex,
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

type RGB = readonly [number, number, number];
type RGBA = readonly [number, number, number, number];

function parseColor(color: string): RGBA {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    return hexToRGBA(trimmed);
  }
  const match = trimmed.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i,
  );
  if (match) {
    return [
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      match[4] == null ? 1 : Number(match[4]),
    ];
  }
  throw new Error(`Unsupported color: ${color}`);
}

function compositeOver(fg: string, bg: string): RGB {
  const [fr, fgG, fb, fa] = parseColor(fg);
  const [br, bgG, bb] = parseColor(bg);
  return [
    Math.round(fr * fa + br * (1 - fa)),
    Math.round(fgG * fa + bgG * (1 - fa)),
    Math.round(fb * fa + bb * (1 - fa)),
  ];
}

function luminance([red, green, blue]: RGB) {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbContrast(a: RGB, b: RGB) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function compositedContrast(fg: string, bg: string) {
  const [br, bgG, bb] = parseColor(bg);
  const x = luminance(compositeOver(fg, bg));
  const y = luminance([br, bgG, bb]);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// The status text colors are the title, icon and close button of an Alert,
// on its background: 25% of the status color on the surface.
test.each(Object.keys(themes) as ThemeKey[])(
  'status text colors are readable on the surface and an alert in %s, light and dark',
  (key) => {
    const light: Theme = themes[key];
    const dark = getDarkTheme(key) ?? convertToDarkTheme(light);

    for (const { tokens } of [light, dark, convertToDarkTheme(light)]) {
      const { colors } = tokens;
      const surface = compositeOver(colors.surface, '#ffffff');

      for (const name of ['danger', 'warning', 'success', 'info'] as const) {
        // Hex, as some themes use oklch()
        const text = compositeOver(
          RGBAToHex(colors[`${name}Text`]),
          colors.surface,
        );
        const status = compositeOver(RGBAToHex(colors[name]), colors.surface);
        const tint = status.map(
          (channel, i) => channel * 0.25 + surface[i] * 0.75,
        ) as unknown as RGB;

        expect(
          rgbContrast(text, surface),
          `${name} on surface`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          rgbContrast(text, tint),
          `${name} on alert`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  },
);

// The current page in the sidebar: activeText on the gray-20 item, which
// lies on the gray-05 sidebar. Also in automatic dark mode, which apps get
// with `allowDarkMode` when they have no dark theme of their own.
test.each(Object.keys(themes) as ThemeKey[])(
  'the current sidebar page is readable in %s, light and dark',
  (key) => {
    const light: Theme = themes[key];
    const hex = (rgb: RGB) => RGBAToHex(`rgb(${rgb.join(', ')})`);
    const failures: string[] = [];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { activeText, gray, surface } = tokens.colors;
      // Hex, as some themes use oklch()
      const sidebar = compositeOver(RGBAToHex(gray['05']), RGBAToHex(surface));
      const item = compositeOver(RGBAToHex(gray[20]), hex(sidebar));
      const ratio = compositedContrast(RGBAToHex(activeText), hex(item));
      if (ratio < 4.5) {
        failures.push(
          `${mode}: ${activeText} on ${hex(item)} = ${ratio.toFixed(2)}`,
        );
      }
    }

    expect(failures).toEqual([]);
  },
);

// Checked toggleGroup options: primaryText stays readable (>= 4.5:1) on both
// the 12% resting tint and the 15% pressed tint, and the 2px primary inset
// stroke has >= 3:1 contrast against the surface in every theme, light and dark.
test.each(Object.keys(themes) as ThemeKey[])(
  'checked toggleGroup options are readable and distinct in %s, light and dark',
  (key) => {
    const light: Theme = themes[key];
    const failures: string[] = [];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { primary, primaryText, surface } = tokens.colors;
      const surfaceRgb = compositeOver(RGBAToHex(surface), '#ffffff');
      const primaryRgb = compositeOver(RGBAToHex(primary), RGBAToHex(surface));
      const textRgb = compositeOver(RGBAToHex(primaryText), RGBAToHex(surface));
      const restingTint = primaryRgb.map(
        (channel, i) => channel * 0.12 + surfaceRgb[i] * 0.88,
      ) as unknown as RGB;
      const pressedTint = primaryRgb.map(
        (channel, i) => channel * 0.15 + surfaceRgb[i] * 0.85,
      ) as unknown as RGB;
      const restingTextContrast = rgbContrast(textRgb, restingTint);
      const pressedTextContrast = rgbContrast(textRgb, pressedTint);
      const strokeContrast = rgbContrast(primaryRgb, surfaceRgb);
      if (restingTextContrast < 4.5) {
        failures.push(
          `${mode}: resting text contrast = ${restingTextContrast.toFixed(2)}`,
        );
      }
      if (pressedTextContrast < 4.5) {
        failures.push(
          `${mode}: pressed text contrast = ${pressedTextContrast.toFixed(2)}`,
        );
      }
      if (strokeContrast < 3) {
        failures.push(
          `${mode}: stroke contrast = ${strokeContrast.toFixed(2)}`,
        );
      }
    }

    expect(failures).toEqual([]);
  },
);

// The bar is all that shows of the button that changes the size of a sheet.
test.each(Object.keys(themes) as ThemeKey[])(
  'the handle of a sheet with sizes has 3:1 contrast in %s, light and dark',
  (key) => {
    const { css } = compile(path.join(__dirname, '../Modal.module.scss'));
    const amounts = [
      ...css.matchAll(
        /\.handleButton(?::hover)? \.handle \{\s*background: color-mix\(in srgb, var\(--colors-primary-text\) (\d+)%, transparent\)/g,
      ),
    ].map((match) => Number(match[1]) / 100);

    // At rest and with a mouse over it.
    expect(amounts).toHaveLength(2);

    const light: Theme = themes[key];
    const failures: string[] = [];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { gray, primaryText, surface } = tokens.colors;

      // A modal is gray-05 in dark mode.
      for (const background of [surface, gray['05']]) {
        const panel = compositeOver(RGBAToHex(background), RGBAToHex(surface));
        const text = compositeOver(RGBAToHex(primaryText), RGBAToHex(surface));

        for (const amount of amounts) {
          const bar = text.map(
            (channel, i) => channel * amount + panel[i] * (1 - amount),
          ) as unknown as RGB;
          const ratio = rgbContrast(bar, panel);
          if (ratio < 3) {
            failures.push(`${mode}: ${amount} = ${ratio.toFixed(2)}`);
          }
        }
      }
    }

    expect(failures).toEqual([]);
  },
);

// The muted text of a grouped ListGroup, and of its header and footer, is
// gray-60 with some of the text color. It is on the surface, or on a pressed
// or lit row: 7% of the text color on the surface. Also the chevron, and the
// gray button of a swipe. The other buttons have the colors of a Button.
test('a grouped list, a pressed row and the gray button of a swipe are readable, light and dark', () => {
  const failures: string[] = [];

  for (const key of Object.keys(themes) as ThemeKey[]) {
    const light: Theme = themes[key];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { colors } = tokens;
      const surface = compositeOver(RGBAToHex(colors.surface), '#ffffff');
      const on = (color: string) =>
        compositeOver(RGBAToHex(color), RGBAToHex(colors.surface));

      const mix = (a: RGB, b: RGB, part: number) =>
        a.map((x, i) => x * part + b[i] * (1 - part)) as unknown as RGB;
      const text = on(colors.primaryText);
      const muted = mix(on(colors.gray[60]), text, 0.8);
      const chevron = mix(on(colors.gray[50]), text, 0.75);
      const pressed = mix(text, surface, 0.07);

      const pairs: Record<string, [RGB, RGB, number]> = {
        muted: [muted, surface, 4.5],
        'muted pressed': [muted, pressed, 4.5],
        chevron: [chevron, surface, 3],
        'chevron pressed': [chevron, pressed, 3],
        neutral: [text, mix(text, surface, 0.14), 4.5],
      };

      for (const [name, [a, b, wanted]] of Object.entries(pairs)) {
        const ratio = rgbContrast(a, b);
        if (ratio < wanted) {
          failures.push(`${key} ${mode} ${name}: ${ratio.toFixed(2)}`);
        }
      }
    }
  }

  expect(failures).toEqual([]);
});

// A tinted Badge has the text color of its intent, with some of the primary
// text color, on 8% of the same color.
// It lies on the surface, or on a pressed or hovered row, which is up to 7%
// of the text color.
test('a tinted badge is readable, light and dark', () => {
  const failures: string[] = [];

  for (const key of Object.keys(themes) as ThemeKey[]) {
    const light: Theme = themes[key];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { colors } = tokens;
      const surface = compositeOver(RGBAToHex(colors.surface), '#ffffff');
      const on = (color: string) =>
        compositeOver(RGBAToHex(color), RGBAToHex(colors.surface));

      const mix = (a: RGB, b: RGB, part: number) =>
        a.map((x, i) => x * part + b[i] * (1 - part)) as unknown as RGB;
      const row = mix(on(colors.primaryText), surface, 0.07);

      for (const name of [
        'primaryText',
        'dangerText',
        'warningText',
        'successText',
      ] as const) {
        const text = mix(on(colors[name]), on(colors.primaryText), 0.8);

        for (const [place, behind] of [
          ['surface', surface],
          ['row', row],
        ] as const) {
          const ratio = rgbContrast(text, mix(text, behind, 0.08));
          if (ratio < 4.5) {
            failures.push(
              `${key} ${mode} ${name} on ${place}: ${ratio.toFixed(2)}`,
            );
          }
        }
      }
    }
  }

  expect(failures).toEqual([]);
});

// ScrollToEndButton has the colors of the page the other way round.
test('the text of a scroll to end button is readable, light and dark', () => {
  const failures: string[] = [];

  for (const key of Object.keys(themes) as ThemeKey[]) {
    const light: Theme = themes[key];

    for (const [mode, { tokens }] of [
      ['light', light],
      ['dark', getDarkTheme(key) ?? convertToDarkTheme(light)],
      ['automatic dark', convertToDarkTheme(light)],
    ] as const) {
      const { primaryText, surface } = tokens.colors;
      const ratio = compositedContrast(
        RGBAToHex(surface),
        RGBAToHex(primaryText),
      );
      if (ratio < 4.5) {
        failures.push(`${key} ${mode}: ${ratio.toFixed(2)}`);
      }
    }
  }

  expect(failures).toEqual([]);
});

// The themes the Storybook tests check, light and in dark mode.
const CANARY_THEMES = [
  'default',
  'retro-os',
  'tron-legacy',
  'wall-street',
] as const;

function canaryVariants() {
  return CANARY_THEMES.flatMap((key) => {
    const light: Theme = themes[key];
    return [
      [`${key} light`, light],
      [`${key} dark`, getDarkTheme(key) ?? convertToDarkTheme(light)],
      [`${key} automatic dark`, convertToDarkTheme(light)],
    ] as const;
  });
}

// The value of a color token in CSS, like `var(--colors-gray-80)`.
function tokenColor(theme: Theme, css: string) {
  const match = css.match(/^var\(--colors-gray-(\d+)\)$/);
  if (match == null) {
    throw new Error(`Not a gray token: ${css}`);
  }
  return theme.tokens.colors.gray[match[1] as '50'];
}

// Muted text uses gray-50, and stories use gray-60 for text too.
test('the text grays are readable on the surface in the canary themes, light and dark', () => {
  const failures: string[] = [];

  for (const [name, { tokens }] of canaryVariants()) {
    const { gray, surface } = tokens.colors;

    for (const step of ['50', '60'] as const) {
      const ratio = compositedContrast(gray[step], surface);
      if (ratio < 4.5) {
        failures.push(`${name}: gray[${step}] = ${ratio.toFixed(2)}`);
      }
    }
  }

  expect(failures).toEqual([]);
});

test('Avatar initials are readable in the canary themes, light and dark', () => {
  const { css } = compile(path.join(__dirname, '../Avatar.module.scss'));
  const rule = (selector: string) =>
    css.split('}').find((r) => r.trim().startsWith(`${selector} {`)) ?? '';

  const declaration = (selector: string, name: string) =>
    rule(selector).match(new RegExp(`\\s${name}: ([^;]+);`))?.[1];

  // Opacity would mix the text with the background.
  expect(declaration('.fallback', 'opacity')).toBeUndefined();

  for (const [name, theme] of canaryVariants()) {
    const text = tokenColor(theme, declaration('.fallback', 'color')!);
    const background = tokenColor(theme, declaration('.avatar', 'background')!);

    expect(compositedContrast(text, background), name).toBeGreaterThanOrEqual(
      4.5,
    );
  }
});

// The bar is see-through, so anything can be behind it. Black and white are
// the worst. The colors come from the CSS, and the browser test in
// e2e/storybook looks at the ones on the screen.
test('the subtitle in the bar of a MobilePage is readable over any content in all themes', () => {
  const { css } = compile(path.join(__dirname, '../MobilePage.module.scss'));
  const bar = css.match(/--MobilePage-background\) (\d+)%, transparent/)?.[1];
  const text = css.match(
    /\.bar \.subtitle \{[^}]*--colors-primary-text\) (\d+)%/,
  )?.[1];
  const mix = (a: RGB, b: RGB, percent: string | undefined) =>
    a.map(
      (channel, i) =>
        (channel * Number(percent) + b[i] * (100 - Number(percent))) / 100,
    ) as unknown as RGB;
  const failures: string[] = [];

  for (const key of Object.keys(themes) as ThemeKey[]) {
    const light: Theme = themes[key];

    for (const { tokens } of [
      light,
      getDarkTheme(key) ?? light,
      convertToDarkTheme(light),
    ]) {
      const { surface, primaryText, gray } = tokens.colors;
      const color = mix(
        compositeOver(RGBAToHex(primaryText), RGBAToHex(surface)),
        compositeOver(RGBAToHex(gray[50]), RGBAToHex(surface)),
        text,
      );

      for (const content of ['#000000', '#ffffff']) {
        const behind = compositeOver(content, content);
        const background = mix(
          compositeOver(RGBAToHex(surface), content),
          behind,
          bar,
        );
        const ratio = rgbContrast(color, background);

        // Also when a number is not found, as NaN is not bigger.
        if (!(ratio >= 4.5)) {
          failures.push(`${key} over ${content}: ${ratio.toFixed(2)}`);
        }
      }
    }
  }

  expect(failures).toEqual([]);
});

// Fields hide their border on focus, so the ring is the only sign of focus
test('the default focus ring has 3:1 contrast in light and dark', () => {
  const light: Theme = themes.default;

  for (const { tokens } of [light, convertToDarkTheme(light)]) {
    const { surface, base } = tokens.colors;

    expect(
      compositedContrast(tokens.focusRing.color, surface),
    ).toBeGreaterThanOrEqual(3);
    expect(
      compositedContrast(tokens.focusRing.color, base),
    ).toBeGreaterThanOrEqual(3);
  }
});

// CircularProgress draws the spinner in the secondary color
test('the default spinner color has 3:1 contrast in light and dark', () => {
  const light: Theme = themes.default;

  for (const { tokens } of [light, convertToDarkTheme(light)]) {
    const { secondary, surface } = tokens.colors;

    expect(compositedContrast(secondary, surface)).toBeGreaterThanOrEqual(3);
  }
});

test.each(presetThemeKeys)(
  '%s has readable contrast, focus ring, and touch targets in light and dark',
  (key) => {
    const light: Theme = themes[key];
    const pairedDark = getDarkTheme(key);
    const variants: [string, Theme][] = [['light', light]];
    if (pairedDark) {
      expect(isDarkTheme(pairedDark)).toBe(true);

      variants.push(['paired-dark', pairedDark]);
    } else {
      // Every new preset without a paired dark theme must already be dark.
      expect(isDarkTheme(light)).toBe(true);
    }

    const failures: string[] = [];

    for (const [mode, { tokens }] of variants) {
      const c = tokens.colors;
      const checks: [string, string, string, number][] = [
        ['primaryText on surface', c.primaryText, c.surface, 4.5],
        ['baseText on base', c.baseText, c.base, 4.5],
        ['onPrimary on primary', c.onPrimary, c.primary, 4.5],
        ['onPrimary on primaryLight', c.onPrimary, c.primaryLight, 4.5],
        ['onPrimary on primaryDark', c.onPrimary, c.primaryDark, 4.5],
        ['primary on surface', c.primary, c.surface, 4.5],
        // The current sidebar page (activeText) is checked above, also in
        // automatic dark mode.
        ['gray[05] vs surface (subtle tint)', c.gray['05'], c.surface, 1.05],
        ['gray[20] vs surface (badge/active row)', c.gray[20], c.surface, 1.25],
        ['onDanger on danger', c.onDanger, c.danger, 4.5],
        ['onPrimary on danger (danger button)', c.onPrimary, c.danger, 4.5],
        [
          'onPrimary on dangerLight (danger button active)',
          c.onPrimary,
          c.dangerLight,
          4.5,
        ],
        [
          'onPrimary on dangerDark (danger button hover)',
          c.onPrimary,
          c.dangerDark,
          4.5,
        ],
        ['onSuccess on success', c.onSuccess, c.success, 4.5],
        ['onWarning on warning', c.onWarning, c.warning, 4.5],
        ['formsText on formsBackground', c.formsText, c.formsBackground, 4.5],
        [
          'formsText on formsBackgroundHover',
          c.formsText,
          c.formsBackgroundHover,
          4.5,
        ],
        [
          'formsText on formsBackgroundFocus',
          c.formsText,
          c.formsBackgroundFocus,
          4.5,
        ],
        [
          'primaryText on formsBackground',
          c.primaryText,
          c.formsBackground,
          4.5,
        ],
        [
          'primaryText on formsBackgroundHover',
          c.primaryText,
          c.formsBackgroundHover,
          4.5,
        ],
        [
          'primaryText on formsBackgroundFocus',
          c.primaryText,
          c.formsBackgroundFocus,
          4.5,
        ],
        [
          'formsTextPlaceholder on formsBackground',
          c.formsTextPlaceholder,
          c.formsBackground,
          4.5,
        ],
        [
          'formsTextPlaceholder on formsBackgroundHover',
          c.formsTextPlaceholder,
          c.formsBackgroundHover,
          4.5,
        ],
        [
          'formsTextPlaceholder on formsBackgroundFocus',
          c.formsTextPlaceholder,
          c.formsBackgroundFocus,
          4.5,
        ],
        [
          'formsBorder on surface (control outline)',
          c.formsBorder,
          c.surface,
          3.0,
        ],
        [
          'formsBorder on formsBackground (switch thumb)',
          c.formsBorder,
          c.formsBackground,
          3.0,
        ],
        [
          'formsBorderHover on formsBackgroundHover',
          c.formsBorderHover,
          c.formsBackgroundHover,
          3.0,
        ],
        [
          'formsBorderFocus on formsBackgroundFocus',
          c.formsBorderFocus,
          c.formsBackgroundFocus,
          3.0,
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
        ['focusRing.color on surface', tokens.focusRing.color, c.surface, 3.0],
        [
          'focusRing.color on base (mobile header)',
          tokens.focusRing.color,
          c.base,
          3.0,
        ],
      ];

      for (const [label, fg, bg, min] of checks) {
        const ratio = compositedContrast(fg, bg);
        if (ratio < min) {
          failures.push(
            `${key} (${mode}): ${label} (${fg} on ${bg}) = ${ratio.toFixed(2)} < ${min}`,
          );
        }
      }

      const mediumButtonHeight = String(tokens.button.height.m).match(
        /^(\d+)px$/,
      );
      if (mediumButtonHeight == null || Number(mediumButtonHeight[1]) < 44) {
        failures.push(
          `${key} (${mode}): button.height.m (${tokens.button.height.m}) must be >= 44px`,
        );
      }

      const formsPadding = String(c.formsPadding).match(/^(\d+)px$/);
      const scale = tokens.typography?.scale ?? 1;
      const inputHeight =
        formsPadding == null ? 0 : Number(formsPadding[1]) * 2 + 22 * scale;
      if (formsPadding == null || inputHeight < 44) {
        failures.push(
          `${key} (${mode}): input height from formsPadding (${c.formsPadding}) and typography.scale (${scale}) = ${inputHeight.toFixed(1)}px < 44px`,
        );
      }
    }

    expect(failures).toEqual([]);
  },
);

// A contained button shows onPrimary on primary, primaryDark (hover) and
// primaryLight (pressed). Outlined buttons show those colors as text on the
// surface. In automatic dark mode the three are flipped one by one.
test.each(Object.keys(themes) as ThemeKey[])(
  'button colors at rest, hover and press are readable in %s in automatic dark mode',
  (key) => {
    const { colors } = convertToDarkTheme(themes[key]).tokens;
    const hex = (color: string) => RGBAToHex(color);
    const failures: string[] = [];

    for (const name of ['primary', 'primaryDark', 'primaryLight'] as const) {
      const state = hex(colors[name]);
      const onState = compositedContrast(hex(colors.onPrimary), state);
      const asText = compositedContrast(state, hex(colors.surface));
      if (onState < 4.5 || asText < 4.5) {
        failures.push(
          `${name} ${state}: text on it ${onState.toFixed(2)}, on surface ${asText.toFixed(2)}`,
        );
      }
    }

    expect(failures).toEqual([]);
  },
);
