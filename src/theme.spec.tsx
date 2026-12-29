import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Profiler, StrictMode, act, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { DarkModeSwitch, ThemeScope } from '.';

import { adjustColor } from './color';
import { breakpointsCss } from './responsiveCss';
import {
  RGBAToHex,
  RGBAToHSLA,
  type Theme,
  ThemeProvider,
  classicTheme,
  convertToDarkTheme,
  type SegmentedControlTokens,
  createTheme,
  hexToHSLA,
  hexToRGBA,
  isDarkTheme,
  useDarkMode,
  useBreakpoints,
  useTokens,
  useTheme,
} from './theme';
import { getThemeVariables } from './themeVariables';

test('theme', () => {
  const theme = createTheme({
    id: 'default',
  });

  expect(theme).toMatchInlineSnapshot(`
    {
      "breakpoints": [
        "screen and (min-width: 0px)",
        "screen and (min-width: 600px)",
        "screen and (min-width: 1200px)",
      ],
      "id": "default",
      "tokens": {
        "borderRadius": {
          "m": "14px",
          "s": "8px",
        },
        "borders": {
          "style": "solid",
          "width": "1px",
        },
        "button": {
          "containedActiveShadow": "none",
          "containedShadow": "none",
          "fontSize": "16px",
          "fontWeight": 600,
          "height": {
            "l": "52px",
            "m": "44px",
            "s": "32px",
          },
          "letterSpacing": "normal",
          "textTransform": "none",
        },
        "colors": {
          "activeText": "#0f172a",
          "base": "#ffffff",
          "baseText": "#334155",
          "black": "#000",
          "border": "#e2e8f0",
          "danger": "#e11d48",
          "dangerDark": "#cd0934",
          "dangerLight": "#f5315c",
          "dangerText": "#af1738",
          "formsBackground": "#fff",
          "formsBackgroundDisabled": "#f8fafc",
          "formsBackgroundError": "#fef2f2",
          "formsBackgroundFocus": "#fff",
          "formsBackgroundHover": "#fff",
          "formsBorder": "#cbd5e1",
          "formsBorderDisabled": "#e2e8f0",
          "formsBorderError": "#dc2626",
          "formsBorderFocus": "transparent",
          "formsBorderHover": "#94a3b8",
          "formsBorderRadius": "10px",
          "formsBorderWidth": "1px",
          "formsError": "#dc2626",
          "formsPadding": "10px",
          "formsShadow": "0 1px 2px rgba(15, 23, 42, 0.06)",
          "formsText": "#0f172a",
          "formsTextDisabled": "#64748b",
          "formsTextError": "#0f172a",
          "formsTextPlaceholder": "#64748b",
          "gray": {
            "05": "#f8fafc",
            "10": "#f1f5f9",
            "20": "#e2e8f0",
            "30": "#cbd5e1",
            "40": "#94a3b8",
            "50": "#64748b",
            "60": "#475569",
            "70": "#334155",
            "80": "#1e293b",
            "90": "#0f172a",
            "95": "#020617",
          },
          "info": "#0369a1",
          "infoLight": "#f0f9ff",
          "infoText": "#036092",
          "infoTint": "#bae6fd",
          "linkText": "#0369a1",
          "onDanger": "#fff",
          "onPrimary": "#fff",
          "onSuccess": "#fff",
          "onWarning": "#111827",
          "primary": "#0f172a",
          "primaryDark": "#2f374a",
          "primaryLight": "#232b3e",
          "primaryText": "#0f172a",
          "red": {
            "05": "#fef2f2",
            "10": "#fee2e2",
            "20": "#fecaca",
            "30": "#fca5a5",
            "40": "#f87171",
            "50": "#ef4444",
            "60": "#dc2626",
            "70": "#b91c1c",
            "80": "#991b1b",
            "90": "#7f1d1d",
            "95": "#450a0a",
          },
          "secondary": "#ea580c",
          "secondaryDark": "#d64400",
          "secondaryLight": "#fe6c20",
          "selection": {
            "background": "#192134",
            "text": "#fff",
          },
          "success": "#15803d",
          "successLight": "#ecfdf5",
          "successText": "#116a32",
          "successTint": "#a7f3d0",
          "surface": "#ffffff",
          "tooltipBackground": "#0f172a",
          "tooltipBorder": "#1e293b",
          "tooltipText": "#f8fafc",
          "warning": "#f59e0b",
          "warningLight": "#fffbeb",
          "warningText": "#8f5d06",
          "warningTint": "#fde68a",
          "white": "#fff",
        },
        "cursor": {
          "pointer": "pointer",
        },
        "focusRing": {
          "color": "#0f172a",
          "width": "2px",
        },
        "fonts": {
          "base": "Inter",
          "heading": "'Plus Jakarta Sans', var(--fonts-base), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif",
        },
        "shadows": {
          "elevation0": "none",
          "elevation1": "0 0 1px color-mix(in srgb, var(--colors-primary-text, currentColor) 20%, transparent), 0 1px 2px rgba(15, 23, 42, 0.06), 0 2px 6px -1px rgba(15, 23, 42, 0.06), 0 8px 20px -8px rgba(15, 23, 42, 0.12)",
          "elevation2": "0 0 0 1px color-mix(in srgb, var(--colors-primary-text, currentColor) 7%, transparent), 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 12px -4px rgba(15, 23, 42, 0.08), 0 20px 40px -12px rgba(15, 23, 42, 0.16)",
        },
        "spacing": {
          "auto": "auto",
          "l": "24px",
          "m": "16px",
          "none": "0px",
          "s": "8px",
          "xl": "32px",
          "xs": "4px",
          "xxl": "64px",
          "xxs": "2px",
        },
        "typography": {
          "scale": 1,
        },
        "zIndex": [
          0,
          100,
          200,
          300,
          400,
          500,
          600,
          700,
          800,
          900,
        ],
      },
    }
  `);
});

// The snapshot is the default theme from before the crisp default
test('classicTheme gives the old default look', () => {
  const theme = createTheme({
    ...classicTheme,
    id: 'default',
  });

  expect(theme).toMatchInlineSnapshot(`
    {
      "breakpoints": [
        "screen and (min-width: 0px)",
        "screen and (min-width: 600px)",
        "screen and (min-width: 1200px)",
      ],
      "id": "default",
      "tokens": {
        "borderRadius": {
          "m": "6px",
          "s": "4px",
        },
        "borders": {
          "style": "solid",
          "width": "1px",
        },
        "button": {
          "containedActiveShadow": "none",
          "containedShadow": "none",
          "fontSize": "18px",
          "fontWeight": 600,
          "height": {
            "l": "56px",
            "m": "48px",
            "s": "32px",
          },
          "letterSpacing": "normal",
          "textTransform": "none",
        },
        "colors": {
          "activeText": "#0066bf",
          "base": "#ffffff",
          "baseText": "#374151",
          "black": "#000",
          "border": "#e5e7eb",
          "danger": "#d2322d",
          "dangerDark": "#be1e19",
          "dangerLight": "#e64641",
          "dangerText": "#ac2925",
          "formsBackground": "#f9fafb",
          "formsBackgroundDisabled": "#f3f4f6",
          "formsBackgroundError": "#fef2f2",
          "formsBackgroundFocus": "#fff",
          "formsBackgroundHover": "#fff",
          "formsBorder": "#d1d5db",
          "formsBorderDisabled": "#ccc",
          "formsBorderError": "#dc2626",
          "formsBorderFocus": "transparent",
          "formsBorderHover": "#9ca3af",
          "formsBorderRadius": "4px",
          "formsBorderWidth": "1px",
          "formsError": "#dc2626",
          "formsPadding": "8px",
          "formsShadow": "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.06)",
          "formsText": "#4b5563",
          "formsTextDisabled": "#6b7280",
          "formsTextError": "#4b5563",
          "formsTextPlaceholder": "#6b7280",
          "gray": {
            "05": "#f9fafb",
            "10": "#f3f4f6",
            "20": "#e5e7eb",
            "30": "#d1d5db",
            "40": "#9ca3af",
            "50": "#6b7280",
            "60": "#4b5563",
            "70": "#374151",
            "80": "#1f2937",
            "90": "#111827",
            "95": "#030712",
          },
          "info": "#0c5460",
          "infoLight": "#d1ecf1",
          "infoText": "#0c5460",
          "infoTint": "#c7e2e7",
          "linkText": "#0074d9",
          "onDanger": "#fff",
          "onPrimary": "#fff",
          "onSuccess": "#fff",
          "onWarning": "#111827",
          "primary": "#0074d9",
          "primaryDark": "#0060c5",
          "primaryLight": "#1488ed",
          "primaryText": "#1f2937",
          "red": {
            "05": "#fef2f2",
            "10": "#fee2e2",
            "20": "#fecaca",
            "30": "#fca5a5",
            "40": "#f87171",
            "50": "#ef4444",
            "60": "#dc2626",
            "70": "#b91c1c",
            "80": "#991b1b",
            "90": "#7f1d1d",
            "95": "#450a0a",
          },
          "secondary": "#a2c14e",
          "secondaryDark": "#8ead3a",
          "secondaryLight": "#b6d562",
          "selection": {
            "background": "#0a7ee3",
            "text": "#000",
          },
          "success": "#047857",
          "successLight": "#d4edda",
          "successText": "#04694c",
          "successTint": "#cae3d0",
          "surface": "#ffffff",
          "tooltipBackground": "#303538",
          "tooltipBorder": "#424548",
          "tooltipText": "#ffffff",
          "warning": "#fbbf24",
          "warningLight": "#fff3cd",
          "warningText": "#8e6603",
          "warningTint": "#f5e9c3",
          "white": "#fff",
        },
        "cursor": {
          "pointer": "pointer",
        },
        "focusRing": {
          "color": "rgba(64, 122, 230, 0.6)",
          "width": "2px",
        },
        "fonts": {
          "base": "Inter",
          "heading": "var(--fonts-base), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif",
        },
        "shadows": {
          "elevation0": "none",
          "elevation1": "0 1px 2px rgba(0, 0, 0, 0.1), 0 1px 4px rgba(0, 0, 0, 0.1)",
          "elevation2": "0px 3px 1px -2px rgba(0,0,0,0.2),0px 2px 2px 0px rgba(0,0,0,0.14),0px 1px 5px 0px rgba(0,0,0,0.12)",
        },
        "spacing": {
          "auto": "auto",
          "l": "24px",
          "m": "16px",
          "none": "0px",
          "s": "8px",
          "xl": "32px",
          "xs": "4px",
          "xxl": "64px",
          "xxs": "2px",
        },
        "typography": {
          "scale": 1,
        },
        "zIndex": [
          0,
          100,
          200,
          300,
          400,
          500,
          600,
          700,
          800,
          900,
        ],
      },
    }
  `);
});

test('useTokens', () => {
  let renderedTokens: ReturnType<typeof useTokens> | undefined;
  function App() {
    const tokens = useTokens();
    // eslint-disable-next-line react-hooks/globals
    renderedTokens = tokens;
    return <></>;
  }

  render(<App />);

  expect(renderedTokens?.colors.dangerDark).toEqual(
    'var(--colors-danger-dark)',
  );
  expect(renderedTokens?.zIndex[1]).toBe('var(--z-index-1)');
});

test('customizes border, typography and button tokens', () => {
  const theme = createTheme({
    colors: { border: '#111111' },
    fonts: { heading: 'Fraunces' },
    borders: { style: 'dashed' },
    typography: { scale: 0.875 },
    button: { textTransform: 'uppercase', height: { s: '40px' } },
  });

  expect(theme.tokens.colors.border).toBe('#111111');
  expect(theme.tokens.fonts).toEqual({ base: 'Inter', heading: 'Fraunces' });
  expect(theme.tokens.borders).toEqual({ width: '1px', style: 'dashed' });
  expect(theme.tokens.typography).toEqual({ scale: 0.875 });
  expect(theme.tokens.button).toEqual({
    containedShadow: 'none',
    containedActiveShadow: 'none',
    fontSize: '16px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: 'normal',
    height: { s: '40px', m: '44px', l: '52px' },
  });

  render(
    <ThemeProvider theme={theme}>
      <span />
    </ThemeProvider>,
  );

  const style = document.documentElement.style;

  expect(style.getPropertyValue('--colors-border')).toBe('#111111');
  expect(style.getPropertyValue('--borders-style')).toBe('dashed');
  expect(style.getPropertyValue('--typography-scale')).toBe('0.875');
  expect(style.getPropertyValue('--button-height-s')).toBe('40px');
});

test('customizes theme tokens and responsive values', () => {
  const theme = createTheme({
    colors: {
      primary: 'var(--brand)',
      gray: { 50: '#555555' },
      brandAccent: 'gold',
    },
    spacing: { compact: '6px' },
    custom: { accent: 'gold' },
    breakpoints: ['screen and (min-width: 0px)'],
    zIndex: [0, 10],
  });
  const customAccent: string = theme.tokens.custom.accent;
  const brandAccent: string = theme.tokens.colors.brandAccent;
  const compactSpacing: string | number = theme.tokens.spacing.compact;

  expect(customAccent).toBe('gold');
  expect(brandAccent).toBe('gold');
  expect(compactSpacing).toBe('6px');
  expect(theme.tokens.colors.gray[40]).toBe('#94a3b8');
  expect(theme.tokens.colors.gray[50]).toBe('#555555');
  expect(theme.tokens.colors.primaryLight).toBe(
    'color-mix(in srgb, var(--brand), white 7.84%)',
  );
  expect(theme.breakpoints).toEqual(['screen and (min-width: 0px)']);
  expect(theme.tokens.zIndex).toEqual([0, 10]);

  function CustomToken() {
    const tokens = useTokens<typeof theme>();
    const accent: string = tokens.custom.accent;
    return <span>{accent}</span>;
  }

  render(
    <ThemeProvider theme={theme}>
      <CustomToken />
    </ThemeProvider>,
  );

  expect(screen.getByText('var(--custom-accent)')).toBeInTheDocument();
});

test('keeps a light surface when only the brand base changes', () => {
  const theme = createTheme({
    colors: { base: '#06131c', primary: '#f8e16c' },
  });

  expect(theme.tokens.colors.surface).toBe('#ffffff');
  expect(theme.tokens.colors.primaryText).toBe('#0f172a');
  expect(theme.tokens.colors.baseText).toBe('#f9fafb');
  expect(theme.tokens.colors.onPrimary).toBe('#111827');
  expect(theme.tokens.colors.formsBackground).toBe('#fff');
  expect(theme.tokens.colors.formsText).toBe('#0f172a');

  const snittfart = createTheme({
    colors: { base: '#911d0a', primary: '#911d0a' },
  });

  expect(snittfart.tokens.colors.surface).toBe('#ffffff');
  expect(snittfart.tokens.colors.primaryText).toBe('#0f172a');
});

test('uses Plus Jakarta Sans for headings, unless the theme sets a base font', () => {
  expect(createTheme({}).tokens.fonts.heading).toMatch(
    /^'Plus Jakarta Sans', var\(--fonts-base\), /,
  );
  expect(
    createTheme({ fonts: { base: 'IBM Plex Mono' } }).tokens.fonts.heading,
  ).toMatch(/^var\(--fonts-base\), /);
  expect(createTheme(classicTheme).tokens.fonts.heading).toMatch(
    /^var\(--fonts-base\), /,
  );
});

const contrast = (a: string, b: string) => {
  const [x, y] = [a, b].map((color) => {
    const [r, g, bl] = hexToRGBA(color).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  });
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe('default focus ring', () => {
  test('is the primary color when that has 3:1 on the surface', () => {
    expect(createTheme({}).tokens.focusRing).toEqual({
      width: '2px',
      color: '#0f172a',
    });
  });

  test('is darkened for a light primary color', () => {
    const { focusRing, colors } = createTheme({
      colors: { primary: '#fde047' },
    }).tokens;

    expect(focusRing.color).not.toBe('#fde047');
    expect(contrast(focusRing.color, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  test('is lightened for a dark primary on a dark surface', () => {
    const { focusRing, colors } = createTheme({
      colors: { primary: '#1e3a8a', surface: '#0b1120' },
    }).tokens;

    expect(contrast(focusRing.color, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  test('keeps a primary color it cannot measure, and a color set by the theme', () => {
    expect(
      createTheme({ colors: { primary: 'var(--brand)' } }).tokens.focusRing
        .color,
    ).toBe('var(--brand)');
    expect(
      createTheme({ focusRing: { color: 'red' } }).tokens.focusRing.color,
    ).toBe('red');
  });
});

describe('link text', () => {
  test('is the primary color when that looks different from the text', () => {
    expect(
      createTheme({ colors: { primary: '#0f766e' } }).tokens.colors.linkText,
    ).toBe('#0f766e');
  });

  test('is the info color when the primary looks like the text', () => {
    const { colors } = createTheme({
      colors: { primary: '#111111', primaryText: '#000000', info: '#1d4ed8' },
    }).tokens;

    expect(colors.linkText).toBe('#1d4ed8');
  });

  test('makes the info color readable on the surface', () => {
    const { colors } = createTheme({
      colors: { primary: '#111111', primaryText: '#000000', info: '#bae6fd' },
    }).tokens;

    expect(colors.linkText).toBe('#5d737f');
    expect(contrast(colors.linkText, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('measures a see-through info color on the surface', () => {
    const { colors } = createTheme({ colors: { info: '#0369a180' } }).tokens;

    // Half of #0369a1 on white is #81b4d0, made readable
    expect(colors.linkText).toBe('#53758e');
    expect(contrast(colors.linkText, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('is a blue when the info color looks like the text too', () => {
    const { colors } = createTheme({ colors: { info: '#0f172a' } }).tokens;

    expect(colors.linkText).toBe('#0369a1');
  });

  test('skips an info color it can not measure', () => {
    const { colors } = createTheme({ colors: { info: 'var(--info)' } }).tokens;

    expect(colors.linkText).toBe('#0369a1');
  });

  test('measures see-through text on the surface', () => {
    // The text is seen as #333333, the same as the primary and info colors
    const { colors } = createTheme({
      colors: { primary: '#333333', primaryText: '#000000cc', info: '#333333' },
    }).tokens;

    expect(colors.linkText).toBe('#0369a1');
  });

  test('takes text it can not measure as the default text color', () => {
    const { colors } = createTheme({
      colors: { primaryText: 'var(--colors-gray-90)' },
    }).tokens;

    expect(colors.linkText).toBe('#0369a1');
  });

  test('keeps a primary color that differs from text it can not measure', () => {
    const { colors } = createTheme({
      colors: { primary: '#0f766e', primaryText: 'var(--text)' },
    }).tokens;

    expect(colors.linkText).toBe('#0f766e');
  });

  test('is the primary color when no link color looks different', () => {
    const { colors } = createTheme({
      colors: { primary: '#0369a2', primaryText: '#0369a1', info: '#0369a1' },
    }).tokens;

    expect(colors.linkText).toBe('#0369a2');
  });

  test('is the primary color when a color can not be measured', () => {
    const { colors } = createTheme({
      colors: { primary: 'var(--brand)', primaryText: '#000000' },
    }).tokens;

    expect(colors.linkText).toBe('var(--brand)');
  });

  test.each([
    ['#16a34a', '#2563eb'],
    ['#ec4899', '#7c3aed'],
  ])('is readable on a strong surface, like %s', (surface, primary) => {
    const { colors } = createTheme({ colors: { surface, primary } }).tokens;

    expect(contrast(colors.linkText, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('keeps a link color set by the theme', () => {
    const { colors } = createTheme({
      colors: { primary: '#111111', linkText: '#7c3aed' },
    }).tokens;

    expect(colors.linkText).toBe('#7c3aed');
  });
});

// The current page in the sidebar. It shows the theme, so it is the primary
// color, not the link color: many themes set a blue link color, and a
// near-black primary gets a blue link color too.
describe('active text', () => {
  test('is the primary color, also when that looks like the text', () => {
    const { colors } = createTheme({}).tokens;

    expect(colors.linkText).toBe('#0369a1');
    expect(colors.activeText).toBe('#0f172a');
  });

  test('is the primary color, not a link color set by the theme', () => {
    const { colors } = createTheme({
      colors: { primary: '#9a3412', linkText: '#0000ee' },
    }).tokens;

    expect(colors.activeText).toBe('#9a3412');
  });

  test('makes a light primary color readable on the gray background', () => {
    const { colors } = createTheme({ colors: { primary: '#ff3d97' } }).tokens;

    expect(colors.activeText).toBe('#cc005f');
    expect(contrast(colors.activeText, colors.gray[20])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(colors.activeText, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('measures on the gray background the theme sets', () => {
    const { colors } = createTheme({
      colors: { primary: '#0074d9', gray: { 20: '#cccccc' } },
    }).tokens;

    expect(contrast(colors.activeText, '#cccccc')).toBeGreaterThanOrEqual(4.5);
  });

  test('is readable on the item when no color is readable on the surface too', () => {
    const { colors } = createTheme({
      colors: { gray: { 20: '#555555' } },
    }).tokens;

    expect(contrast(colors.activeText, '#555555')).toBeGreaterThanOrEqual(4.5);
  });

  test('keeps a primary color that is readable on the item alone', () => {
    // No color is readable on both black and #dddddd
    const { colors } = createTheme({
      colors: {
        primary: '#ff6600',
        surface: '#dddddd',
        gray: { 20: '#000000' },
      },
    }).tokens;

    expect(colors.activeText).toBe('#ff6600');
  });

  test('measures a see-through item background on the sidebar', () => {
    const { colors } = createTheme({
      colors: { primary: '#767676', gray: { 20: '#00000080' } },
    }).tokens;
    // Half black on the gray-05 sidebar
    const [r, g, b] = hexToRGBA(colors.gray['05']);
    const item = RGBAToHex(
      `rgb(${Math.round(r / 2)}, ${Math.round(g / 2)}, ${Math.round(b / 2)})`,
    );

    expect(contrast(colors.activeText, item)).toBeGreaterThanOrEqual(4.5);
  });

  test('skips a see-through item background on a sidebar it can not measure', () => {
    const { colors } = createTheme({
      colors: {
        primary: '#9a3412',
        gray: { '05': 'var(--sidebar)', 20: '#00000080' },
      },
    }).tokens;

    expect(colors.activeText).toBe('#9a3412');
  });

  test('keeps a primary color it can not measure', () => {
    const { colors } = createTheme({
      colors: { primary: 'var(--brand)' },
    }).tokens;

    expect(colors.activeText).toBe('var(--brand)');
  });

  test('keeps an active text color set by the theme', () => {
    const { colors } = createTheme({
      colors: { primary: '#ff3d97', activeText: '#7c3aed' },
    }).tokens;

    expect(colors.activeText).toBe('#7c3aed');
  });

  test('is picked again from the primary color in dark mode', () => {
    const light = createTheme({ colors: { primary: '#ff3d97' } });
    const { colors } = convertToDarkTheme(light).tokens;

    expect(colors.activeText).not.toBe(light.tokens.colors.activeText);
    expect(contrast(colors.activeText, colors.gray[20])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(colors.activeText, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('keeps the hue of a color set by the theme in dark mode', () => {
    const { colors } = convertToDarkTheme(
      createTheme({ colors: { activeText: '#7c3aed' } }),
    ).tokens;

    expect(Math.round(hexToHSLA(colors.activeText)[0])).toBe(
      Math.round(hexToHSLA('#7c3aed')[0]),
    );
    expect(contrast(colors.activeText, colors.gray[20])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  // A theme object made by hand, or by an older version of the library
  test('is left out in dark mode when the light theme has none', () => {
    const light = createTheme({});
    delete (light.tokens.colors as Record<string, unknown>).activeText;

    expect(convertToDarkTheme(light).tokens.colors.activeText).toBeUndefined();
  });
});

describe('primary hover color', () => {
  test('is darker than the primary color', () => {
    expect(
      createTheme({ colors: { primary: '#0f766e' } }).tokens.colors.primaryDark,
    ).toBe('#00625a');
  });

  test('is lighter than a near-black primary color', () => {
    const { colors } = createTheme({ colors: { primary: '#111111' } }).tokens;

    expect(colors.primaryDark).toBe('#313131');
  });

  test('keeps a hover color set by the theme', () => {
    const { colors } = createTheme({
      colors: { primary: '#111111', primaryDark: '#000000' },
    }).tokens;

    expect(colors.primaryDark).toBe('#000000');
  });
});

describe('selection colors', () => {
  test('uses dark text on a light primary color', () => {
    const { selection } = createTheme({ colors: { primary: '#f8e16c' } }).tokens
      .colors;

    expect(selection.background).toBe('#ffeb76');
    expect(selection.text).toBe('#111827');
  });

  test('uses white text on a dark primary color', () => {
    const { selection } = createTheme({ colors: { primary: '#1e3a8a' } }).tokens
      .colors;

    expect(selection.text).toBe('#fff');
  });

  test('picks text for a selection background set by the theme', () => {
    const { selection } = createTheme({
      colors: { primary: '#1e3a8a', selection: { background: '#00d9f5' } },
    }).tokens.colors;

    expect(selection).toEqual({ background: '#00d9f5', text: '#111827' });
  });

  test('keeps selection text set by the theme', () => {
    const { selection } = createTheme({
      colors: { primary: '#f8e16c', selection: { text: '#ffffff' } },
    }).tokens.colors;

    expect(selection).toEqual({ background: '#ffeb76', text: '#ffffff' });
  });

  test('ignores selection colors set to undefined', () => {
    const { selection } = createTheme({
      colors: {
        primary: '#f8e16c',
        selection: { background: undefined, text: undefined },
      },
    }).tokens.colors;

    expect(selection).toEqual({ background: '#ffeb76', text: '#111827' });
  });

  test('measures a light rgb() primary color', () => {
    const { selection } = createTheme({
      colors: { primary: 'rgb(248 225 108)' },
    }).tokens.colors;

    expect(selection.background).toBe(
      'color-mix(in srgb, rgb(248 225 108), white 3.92%)',
    );
    expect(selection.text).toBe('#111827');
  });

  test('measures a see-through background on top of the surface', () => {
    const onDark = createTheme({
      colors: { surface: '#101010', selection: { background: '#ffffff1a' } },
    }).tokens.colors.selection;
    const onLight = createTheme({
      colors: { primary: '#1e3a8a80' },
    }).tokens.colors.selection;
    const onUnknown = createTheme({
      colors: {
        surface: 'var(--page)',
        selection: { background: 'rgb(0 0 0 / 10%)' },
      },
    }).tokens.colors.selection;

    expect(onDark.text).toBe('#fff');
    expect(onLight.text).toBe('#111827');
    expect(onUnknown.text).toBe('#fff');
  });

  test('measures a light rgb() primary color on a dark theme', () => {
    const dark = convertToDarkTheme(
      createTheme({ colors: { primary: 'rgb(248 225 108)' } }),
    );

    expect(dark.tokens.colors.selection).toEqual({
      background: 'color-mix(in srgb, #f1dc73, #121212 3.92%)',
      text: '#111827',
    });
  });

  test('measures the mix with white that the theme outputs', () => {
    // Mixed with 3.92% white, this gray has 4.76:1 with white text, but
    // 109 + 10 would only have 4.41:1
    const { selection } = createTheme({
      colors: { primary: 'rgb(109 109 109)' },
    }).tokens.colors;

    expect(selection.text).toBe('#fff');
  });

  test.each([
    'hsl(240 100% 50%)',
    'hsl(240deg 100% 50%)',
    'hsl(0.6667turn 100% 50%)',
    'hsl(4.1888rad 100% 50%)',
    'hsl(266.67grad 100% 50%)',
    'hsl(-120deg 100% 50%)',
    'hsl(600deg 100% 50%)',
    'oklch(45% 0.31 0.73turn)',
  ])('reads the hue of %s as blue', (background) => {
    const { selection } = createTheme({ colors: { selection: { background } } })
      .tokens.colors;

    expect(selection.text).toBe('#fff');
  });

  test.each([
    ['color-mix(in srgb, white 70%, black)', '#111827'],
    ['color-mix(in srgb, 30% black, white)', '#111827'],
    ['color-mix(in srgb, rgb(0, 0, 0) 80%, #fff)', '#fff'],
    ['color-mix(in srgb, white, black)', '#000'],
    ['color-mix(in srgb, black 40%, black 40%)', '#fff'],
    ['color-mix(in srgb, black 60%, white 60%)', '#000'],
    ['color-mix(in srgb, rgb(0 0 0 / 0) 20%, black)', '#fff'],
    ['color-mix(in srgb, transparent, transparent)', '#111827'],
  ])('measures %s', (background, text) => {
    const { selection } = createTheme({ colors: { selection: { background } } })
      .tokens.colors;

    expect(selection.text).toBe(text);
  });

  test.each([
    'color-mix(in oklch, white, black)',
    'color-mix(in srgb, var(--brand), white)',
    'color-mix(in srgb, white, black, red)',
    'color-mix(in srgb, 50% white 50%, black)',
    'color-mix(in srgb, white 120%, black)',
    'color-mix(in srgb, white 0%, black 0%)',
    'hsl(240unknown 100% 50%)',
  ])('keeps white text for %s, which it cannot measure', (background) => {
    const { selection } = createTheme({
      colors: { primary: '#f8e16c', selection: { background } },
    }).tokens.colors;

    expect(selection.text).toBe('#fff');
  });

  test('keeps white text on a see-through surface', () => {
    // The page under a nested theme can be dark
    const { selection } = createTheme({
      colors: { surface: '#ffffff00', selection: { background: '#ffffff1a' } },
    }).tokens.colors;

    expect(selection.text).toBe('#fff');
  });

  test('measures a see-through background on a dark theme', () => {
    const dark = convertToDarkTheme(
      createTheme({ colors: { selection: { background: '#0f766e33' } } }),
    );

    expect(dark.tokens.colors.selection.text).toBe('#fff');
  });

  test('keeps white text for a color it cannot measure', () => {
    const { selection } = createTheme({
      colors: { primary: 'var(--brand)' },
    }).tokens.colors;

    expect(selection.text).toBe('#fff');
  });
});

test('keeps a dark tooltip when a dark theme flips the gray scale', () => {
  const theme = createTheme({
    colors: { surface: '#06131c', gray: { '05': '#081923', 90: '#eef8f9' } },
  });

  expect(theme.tokens.colors.tooltipBackground).toBe('#0f172a');
  expect(theme.tokens.colors.tooltipText).toBe('#f8fafc');
});

test('derives readable text and controls from an explicit dark surface', () => {
  const theme = createTheme({
    colors: { base: '#06131c', surface: '#1e293b' },
  });

  expect(theme.tokens.colors.primaryText).toBe('#f8fafc');
  expect(theme.tokens.colors.formsBackground).toBe('#263143');
  expect(theme.tokens.colors.formsText).toBe('#f9fafb');
  // The near-black default primary would disappear on a dark surface
  expect(theme.tokens.colors.primary).toBe('#e2e8f0');
  expect(
    contrast(theme.tokens.colors.primary, '#1e293b'),
  ).toBeGreaterThanOrEqual(3);
  expect(
    contrast(theme.tokens.colors.linkText, '#1e293b'),
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    contrast(theme.tokens.colors.linkText, theme.tokens.colors.primaryText),
  ).toBeGreaterThanOrEqual(1.5);

  const midtone = createTheme({ colors: { surface: '#777777' } });

  expect(midtone.tokens.colors.primaryText).toBe('#000');
});

test('a dark surface without its own grays gets a dark gray scale', () => {
  const colors = createTheme({ colors: { surface: '#1e293b' } }).tokens.colors;

  // Hover and focus backgrounds, like in DropdownMenu, Combobox and
  // Accordion, and the Modal background in dark mode.
  for (const key of ['05', '10', '20'] as const) {
    expect(
      contrast(colors.primaryText, colors.gray[key]),
    ).toBeGreaterThanOrEqual(7);
  }

  expect(contrast(colors.gray[70], colors.surface)).toBeGreaterThanOrEqual(7);
  expect(colors.border).not.toBe(colors.surface);
  expect(contrast(colors.border, colors.surface)).toBeGreaterThanOrEqual(1.3);
  expect(colors.base).toBe('#1e293b');
  expect(contrast(colors.baseText, colors.base)).toBeGreaterThanOrEqual(7);
  expect(
    contrast(colors.formsTextPlaceholder, colors.formsBackground),
  ).toBeGreaterThanOrEqual(4.5);

  // What the theme sets wins.
  const custom = createTheme({
    colors: {
      surface: '#1e293b',
      gray: { 50: '#555555' },
      border: '#ff0000',
      base: '#000000',
    },
  }).tokens.colors;

  expect(custom.gray[50]).toBe('#555555');
  expect(custom.gray['05']).toBe(colors.gray['05']);
  expect(custom.border).toBe('#ff0000');
  expect(custom.base).toBe('#000000');

  // A light theme keeps the light grays.
  const light = createTheme({}).tokens.colors;

  expect(light.gray['05']).toBe('#f8fafc');
  expect(light.base).toBe('#ffffff');
  expect(light.border).toBe('#e2e8f0');
});

test.each(['#1e293b', '#0f172a', '#000000', '#334155'])(
  'muted text (gray-50) is readable on the dark surface %s',
  (surface) => {
    const colors = createTheme({ colors: { surface } }).tokens.colors;

    expect(contrast(colors.gray[50], colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  },
);

test('muted text (gray-50) stays the same in a light theme', () => {
  expect(createTheme({}).tokens.colors.gray[50]).toBe('#64748b');
});

const grayKeys = [
  '05',
  '10',
  '20',
  '30',
  '40',
  '50',
  '60',
  '70',
  '80',
  '90',
  '95',
] as const;

// Contrast with black grows with the lightness of a color.
const lightnessOrder = (gray: Record<string, string>) =>
  grayKeys.map((key) => contrast(gray[key], '#000000'));

test.each([
  '#000000',
  '#0f172a',
  '#1e293b',
  '#334155',
  '#475569',
  '#3f3f46',
  '#4c1d95',
  '#14532d',
])(
  'the gray scale on the dark surface %s goes from dark to light',
  (surface) => {
    const { gray } = createTheme({ colors: { surface } }).tokens.colors;
    const order = lightnessOrder(gray);

    for (let i = 1; i < order.length; i++) {
      expect(
        order[i],
        `gray-${grayKeys[i]} ${gray[grayKeys[i]]} after gray-${grayKeys[i - 1]} ${gray[grayKeys[i - 1]]}`,
      ).toBeGreaterThanOrEqual(order[i - 1]);
    }
  },
);

test('the gray scale of a light theme, and grays a theme sets, stay the same', () => {
  expect(createTheme({}).tokens.colors.gray).toMatchObject({
    50: '#64748b',
    60: '#475569',
    70: '#334155',
  });

  const own = createTheme({
    colors: { surface: '#334155', gray: { 60: '#808080' } },
  }).tokens.colors.gray;

  expect(own[60]).toBe('#808080');
});

describe('convertToDarkTheme', () => {
  const lightness = (hex: string) => RGBAToHSLA(...hexToRGBA(hex))[2];

  test('flips the lightness of hex colors', () => {
    const dark = convertToDarkTheme(createTheme({}));

    expect(dark.tokens.colors.surface).toBe('#121212');
    expect(dark.tokens.colors.white).toBe('#121212');
    expect(dark.tokens.colors.black).toBe('#ffffff');
    expect(dark.tokens.colors.gray['05']).toBe('#0e151d');
    expect(dark.tokens.fonts.base).toBe('Inter');
    expect(dark.breakpoints).toEqual(createTheme({}).breakpoints);
  });

  test('gives white a dark gray, not black, and lifts fields off the surface', () => {
    const { colors } = convertToDarkTheme(createTheme({})).tokens;
    const fields = [
      colors.formsBackground,
      colors.formsBackgroundHover,
      colors.formsBackgroundFocus,
    ];

    expect(lightness(colors.surface)).toBeGreaterThan(5);
    expect(fields).toEqual(['#1a1a1a', '#222222', '#222222']);

    for (const field of fields) {
      expect(lightness(field)).toBeGreaterThan(lightness(colors.surface));
      expect(
        contrast(colors.formsTextPlaceholder, field),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.formsText, field)).toBeGreaterThanOrEqual(4.5);
    }

    // Light tints keep their order.
    expect(lightness(colors.gray[10])).toBeGreaterThan(
      lightness(colors.gray['05']),
    );
  });

  test.each(['#fde047', '#7dd3fc', '#86efac', '#f4a261'])(
    'makes a page with the strong color %s dark',
    (surface) => {
      const dark = convertToDarkTheme(createTheme({ colors: { surface } }));
      const { colors } = dark.tokens;

      expect(isDarkTheme(dark)).toBe(true);

      for (const text of [
        colors.primaryText,
        colors.gray[50],
        colors.gray[70],
        colors.linkText,
        colors.dangerText,
      ]) {
        expect(contrast(text, colors.surface)).toBeGreaterThanOrEqual(4.5);
      }

      expect(
        contrast(colors.formsText, colors.formsBackground),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  test('keeps a strong primary color bright', () => {
    const { colors } = convertToDarkTheme(
      createTheme({ colors: { primary: '#fde047', surface: '#fde047' } }),
    ).tokens;

    expect(contrast(colors.primary, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('makes tinted grays dark, and the lines made from them', () => {
    const { colors } = convertToDarkTheme(
      createTheme({
        colors: {
          surface: '#fbf3e0',
          gray: { 20: '#e6cfa1', 30: '#d9bc85', 40: '#c9a35c' },
        },
      }),
    ).tokens;

    // The initials in an Avatar, and text on a hovered item.
    expect(contrast(colors.gray[80], colors.gray[30])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(colors.primaryText, colors.gray[20])).toBeGreaterThan(4.5);
    expect(colors.border).toBe(colors.gray[20]);
    expect(colors.formsBorder).toBe(colors.gray[30]);
    expect(colors.formsBorderHover).toBe(colors.gray[40]);
  });

  test.each(['#559955', '#8f8f8f', '#77aa77', '#9a7b55'])(
    'makes a page with the color %s, from the middle, dark',
    (surface) => {
      const light = createTheme({ colors: { surface } });
      const dark = convertToDarkTheme(light);
      const { colors } = dark.tokens;

      expect(isDarkTheme(light)).toBe(false);
      expect(isDarkTheme(dark)).toBe(true);

      for (const text of [
        colors.primaryText,
        colors.gray[50],
        colors.linkText,
      ]) {
        expect(contrast(text, colors.surface)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  test.each(['#cfa340', '#bfa336', '#888888', '#7d8f5a'])(
    'makes the grays that are backgrounds dark, also when they are %s',
    (gray) => {
      const { colors } = convertToDarkTheme(
        createTheme({
          colors: { gray: { '05': gray, 10: gray, 20: gray, 30: gray } },
        }),
      ).tokens;

      // Like a Badge, and a hovered item.
      for (const background of [
        colors.gray['05'],
        colors.gray[10],
        colors.gray[20],
        colors.gray[30],
      ]) {
        expect(contrast(colors.primaryText, background)).toBeGreaterThanOrEqual(
          4.5,
        );
      }

      // The initials in an Avatar.
      expect(contrast(colors.gray[80], colors.gray[30])).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(colors.border).toBe(colors.gray[20]);
    },
  );

  test('measures a see-through gray as it is seen on the surface', () => {
    const { colors } = convertToDarkTheme(
      createTheme({ colors: { gray: { 20: 'rgb(210 180 120 / 0.9)' } } }),
    ).tokens;
    const [r, g, b, a] = hexToRGBA(colors.gray[20]);
    const [sr, sg, sb] = hexToRGBA(colors.surface);
    const mix = (color: number, under: number) =>
      Math.round(color * a + under * (1 - a));
    const seen = RGBAToHex(`rgb(${mix(r, sr)} ${mix(g, sg)} ${mix(b, sb)})`);

    expect(a).toBeCloseTo(0.9, 2);
    expect(contrast(colors.primaryText, seen)).toBeGreaterThanOrEqual(4.45);
  });

  test('keeps fields that differ from the light surface', () => {
    const light = createTheme({
      colors: {
        surface: '#e5e5e5',
        formsBackground: '#ffffff',
        formsBackgroundHover: '#e5e5e5',
        formsTextPlaceholder: '#555555',
      },
    });
    const { colors } = convertToDarkTheme(light).tokens;

    expect(colors.surface).toBe('#232323');
    // White fields on a gray surface stay darker than it, like in light.
    expect(colors.formsBackground).toBe('#121212');
    expect(colors.formsBackgroundHover).toBe(adjustColor('#232323', 16));
    expect(
      contrast(colors.formsTextPlaceholder, colors.formsBackgroundHover),
    ).toBeGreaterThanOrEqual(4.5);
  });

  test('keeps the placeholder readable on white fields on a tinted page', () => {
    const { colors } = convertToDarkTheme(
      createTheme({
        colors: {
          surface: '#fffbe8',
          formsBackground: '#ffffff',
          formsBackgroundHover: '#ffffff',
          formsBackgroundFocus: '#ffffff',
          formsTextPlaceholder: '#8a8a8a',
        },
      }),
    ).tokens;

    for (const field of [
      colors.formsBackground,
      colors.formsBackgroundHover,
      colors.formsBackgroundFocus,
    ]) {
      expect(
        contrast(colors.formsTextPlaceholder, field),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('makes a blue primary readable as text on the dark gray surface', () => {
    const { colors } = convertToDarkTheme(
      createTheme({ colors: { primary: '#2563eb' } }),
    ).tokens;

    expect(contrast(colors.primary, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  test('measures the placeholder on a see-through field as it is seen', () => {
    for (const field of ['#0000000d', 'transparent']) {
      const { colors } = convertToDarkTheme(
        createTheme({
          colors: {
            formsBackground: field,
            formsBackgroundHover: field,
            formsBackgroundFocus: field,
            formsTextPlaceholder: '#666666',
          },
        }),
      ).tokens;
      const surface = hexToRGBA(colors.surface);

      for (const background of [
        colors.formsBackground,
        colors.formsBackgroundHover,
        colors.formsBackgroundFocus,
      ]) {
        const [r, g, b, a] = hexToRGBA(RGBAToHex(background));
        const seen = RGBAToHex(
          `rgb(${[r, g, b].map((channel, i) => Math.round(channel * a + surface[i] * (1 - a))).join(', ')})`,
        );

        expect(
          contrast(colors.formsTextPlaceholder, seen),
          `${field}: ${colors.formsTextPlaceholder} on ${seen}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test.each([
    ['a light gray primary', { primary: '#e0e0e0' }],
    ['a blue primary', { primary: '#2563eb' }],
  ])(
    'keeps the hover and pressed button colors readable with %s',
    (_name, themeColors) => {
      const { colors } = convertToDarkTheme(
        createTheme({ colors: themeColors }),
      ).tokens;

      for (const state of [
        colors.primary,
        colors.primaryDark,
        colors.primaryLight,
      ]) {
        // Contained: onPrimary on the state color.
        expect(contrast(colors.onPrimary, state)).toBeGreaterThanOrEqual(4.5);
        // Outlined: the state color as text on the surface.
        expect(contrast(state, colors.surface)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  test('leaves fields alone on a surface it can not read', () => {
    const { colors } = convertToDarkTheme(
      createTheme({ colors: { surface: 'var(--page)' } }),
    ).tokens;

    expect(colors.surface).toBe('var(--page)');
    expect(colors.formsBackground).toBe('#121212');
  });

  test('converts color names inside color-mix() and gradients', () => {
    const light = createTheme({
      colors: {
        primary: 'navy',
        fade: 'linear-gradient(to right, white, #f1f5f9)',
        tint: 'color-mix(in srgb, var(--white) 20%, transparent)',
      },
      shadows: { glow: 'radial-gradient(White 10%, var(--colors-white))' },
    });
    const dark = convertToDarkTheme(light);
    const colors = dark.tokens.colors as typeof dark.tokens.colors & {
      fade: string;
      tint: string;
    };

    expect(light.tokens.colors.primaryLight).toMatch(/navy.*white/);
    expect(colors.primaryLight).not.toMatch(/navy|white/);
    expect(colors.primaryLight).toBe(
      light.tokens.colors.primaryLight
        .replace('navy', colors.primary)
        .replace('white', '#121212'),
    );
    expect(colors.fade).toBe('linear-gradient(to right, #121212, #101821)');
    // Custom properties, keywords and transparent stay as they are.
    expect(colors.tint).toBe(
      'color-mix(in srgb, var(--white) 20%, transparent)',
    );
    expect(dark.tokens.shadows.glow).toBe(
      'radial-gradient(#121212 10%, var(--colors-white))',
    );
    // A word that is not in a mix or a gradient can be a font.
    expect(
      convertToDarkTheme(createTheme({ fonts: { base: 'Tan, serif' } })).tokens
        .fonts.base,
    ).toBe('Tan, serif');
  });

  test('leaves functions and custom properties that look like colors', () => {
    const dark = convertToDarkTheme(
      createTheme({
        colors: {
          math: 'linear-gradient(white, black calc(tan(30deg) * 100%))',
          custom: 'linear-gradient(var(--blåwhite), var(--a\\ white), white)',
        },
      }),
    );
    const colors = dark.tokens.colors as typeof dark.tokens.colors & {
      math: string;
      custom: string;
    };

    expect(colors.math).toBe(
      'linear-gradient(#121212, black calc(tan(30deg) * 100%))',
    );
    expect(colors.custom).toBe(
      'linear-gradient(var(--blåwhite), var(--a\\ white), #121212)',
    );

    // `\31 ` is one escape, so `white` is part of the name.
    const escaped = convertToDarkTheme(
      createTheme({
        shadows: { line: 'linear-gradient(var(--a\\31 white), white)' },
      }),
    ).tokens.shadows.line;

    expect(escaped).toBe('linear-gradient(var(--a\\31 white), #121212)');
  });

  test('makes dark accents lighter and keeps light accents', () => {
    const dark = convertToDarkTheme(
      createTheme({ colors: { primary: '#0074d9', secondary: '#6c63ff' } }),
    );

    expect(lightness(dark.tokens.colors.primary)).toBeCloseTo(57.5, 0);
    expect(lightness(dark.tokens.colors.secondary)).toBeCloseTo(69.4, 0);
  });

  test('converts rgb(), hsl() and oklch() colors', () => {
    const dark = convertToDarkTheme(
      createTheme({
        colors: {
          primary: 'oklch(0.32 0.09 285)',
          secondary: 'rgb(100% 0% 0% / 50%)',
          info: 'hsla(200, 50%, 20%, 0.5)',
          success: 'rgb(255, 255, 255)',
          warning: 'oklch(1 0)',
          danger: 'rgb(a, b, c)',
          base: 'var(--brand)',
          surface: 'White',
          formsBorder: 'oklch(0% 0 0)',
        },
      }),
    );

    expect(dark.tokens.colors.primary).toBe('#a8a4d2');
    expect(dark.tokens.colors.secondary).toBe('#f20d0d80');
    expect(dark.tokens.colors.info).toBe('#b5d2e280');
    expect(dark.tokens.colors.success).toBe('#121212');
    expect(dark.tokens.colors.warning).toBe('oklch(1 0)');
    expect(dark.tokens.colors.danger).toBe('rgb(a, b, c)');
    expect(dark.tokens.colors.base).toBe('var(--brand)');
    expect(dark.tokens.colors.surface).toBe('#121212');
    expect(dark.tokens.colors.formsBorder).toBe('#ffffff');
  });

  test('keeps dark shadow colors and darkens light ones', () => {
    const dark = convertToDarkTheme(
      createTheme({
        shadows: {
          elevation1: '0 1px 2px rgba(0, 0, 0, 0.1), 0 0 4px #ffffff',
          elevation2: '0 0 1px #12345',
        },
      }),
    );

    expect(dark.tokens.shadows.elevation1).toBe(
      '0 1px 2px rgba(0, 0, 0, 0.1), 0 0 4px #121212',
    );
    expect(dark.tokens.shadows.elevation2).toBe('0 0 1px #12345');
  });

  // A dark shadow can not be seen on a dark page. The edge of a raised box
  // is made from the text color, so it turns light with the text.
  test('gives the default shadows an edge in the text color, also in dark mode', () => {
    const light = createTheme({});
    const dark = convertToDarkTheme(light);
    const edge =
      /^0 0 (1px|0 1px) color-mix\(in srgb, var\(--colors-primary-text, currentColor\) \d+%, transparent\), /;

    expect(light.tokens.shadows.elevation1).toMatch(edge);
    expect(light.tokens.shadows.elevation2).toMatch(edge);
    expect(dark.tokens.shadows).toEqual(light.tokens.shadows);
    expect(light.tokens.colors.primaryText).toBe('#0f172a');
    expect(dark.tokens.colors.primaryText).toBe('#d6deef');
  });

  // A var() without a fallback makes the whole box-shadow invalid when the
  // variable is missing, so every layer would be gone.
  test('keeps the default shadows when the theme has no text color', () => {
    const theme = createTheme({ colors: { primaryText: undefined } });

    expect(
      (theme.tokens.colors as Record<string, unknown>).primaryText,
    ).toBeUndefined();

    // The variables as the page gets them, so a variable written with a
    // bad value, like `undefined`, also drops the shadow here.
    const variables = getThemeVariables(theme);

    expect(variables).not.toHaveProperty('colors-primary-text');

    const scope = document.createElement('div');

    for (const [key, value] of Object.entries(variables)) {
      scope.style.setProperty(`--${key}`, String(value));
    }
    const box = document.createElement('div');
    scope.append(box);
    document.body.append(scope);
    onTestFinished(() => scope.remove());

    for (const level of ['1', '2']) {
      box.style.boxShadow = `var(--shadows-elevation${level})`;
      const shadow = getComputedStyle(box).boxShadow;

      expect(shadow).toMatch(/^color-mix\(in srgb, currentcolor /i);
      expect(shadow.match(/rgba\(15, 23, 42, [\d.]+\)/g)).toHaveLength(3);
    }
  });

  test('converts the colors inside color-mix()', () => {
    const dark = convertToDarkTheme(
      createTheme({
        colors: {
          primary: 'oklch(0.32 0.09 285)',
          info: 'color-mix(in srgb, rgb(1 2) 50%, #ffffff)',
        },
      }),
    );

    expect(dark.tokens.colors.primaryLight).toBe(
      'color-mix(in srgb, #a8a4d2, #121212 7.84%)',
    );
    expect(dark.tokens.colors.info).toBe(
      'color-mix(in srgb, rgb(1 2) 50%, #121212)',
    );
  });

  test('picks text colors again for the new backgrounds', () => {
    const light = createTheme({
      colors: {
        primary: '#0074d9',
        success: '#00a651',
        danger: 'var(--brand)',
        onBrand: '#ffffff',
      },
    });
    const dark = convertToDarkTheme(light);

    expect(dark.tokens.colors.onSuccess).toBe('#111827');
    expect(dark.tokens.colors.onDanger).toBe('#121212');
    expect(dark.tokens.colors.onBrand).toBe('#121212');
    expect(dark.tokens.colors.selection.text).toBe('#111827');
  });

  test('makes a dark blue light enough for a dark surface', () => {
    const dark = convertToDarkTheme(
      createTheme({ colors: { primary: '#1d1df3' } }),
    );

    expect(lightness(dark.tokens.colors.primary)).toBeGreaterThan(60);
  });

  test('keeps a dark header and picks text again for a light one', () => {
    const darkHeader = convertToDarkTheme(
      createTheme({ colors: { base: '#911d0a' } }),
    );

    expect(darkHeader.tokens.colors.base).toBe('#911d0a');
    expect(darkHeader.tokens.colors.baseText).toBe('#f9fafb');

    const yellowHeader = convertToDarkTheme(
      createTheme({ colors: { base: '#ffe14d' } }),
    );

    expect(yellowHeader.tokens.colors.baseText).toBe('#1f2937');
  });

  test('picks readable text for oklch() colors', () => {
    const theme = createTheme({
      colors: { success: 'oklch(0.68 0.17 155)' },
    });

    expect(theme.tokens.colors.onSuccess).toBe('#111827');
  });

  test('returns a theme that is dark already unchanged', () => {
    const dark = createTheme({
      colors: { surface: '#06131c', primary: '#00d9f5' },
    });

    expect(convertToDarkTheme(dark)).toBe(dark);

    const converted = convertToDarkTheme(createTheme({}));

    expect(convertToDarkTheme(converted)).toBe(converted);
  });

  test('keeps a dark tooltip and converts a light one', () => {
    const dark = convertToDarkTheme(createTheme({}));

    expect(dark.tokens.colors.tooltipBackground).toBe('#0f172a');
    expect(dark.tokens.colors.tooltipText).toBe('#f8fafc');

    const light = convertToDarkTheme(
      createTheme({ colors: { tooltipBackground: '#eeeeee' } }),
    );

    expect(light.tokens.colors.tooltipBackground).toBe('#1d1d1d');
  });

  test('keeps linkText and focusRing readable on a non-black dark surface', () => {
    const contrastOver = (fg: string, bg: string) => {
      const [fr, fgG, fb, fa] = hexToRGBA(fg);
      const [br, bgG, bb] = hexToRGBA(bg);
      const lum = ([r, g, b]: number[]) => {
        const c = [r, g, b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const seen = [
        fr * fa + br * (1 - fa),
        fgG * fa + bgG * (1 - fa),
        fb * fa + bb * (1 - fa),
      ];
      const [l1, l2] = [lum(seen), lum([br, bgG, bb])];
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    // retro-os-like gray surface (#c0c0c0 -> #3f3f3f in dark mode)
    const dark = convertToDarkTheme(
      createTheme({
        colors: { surface: '#c0c0c0', linkText: '#000080' },
        focusRing: { color: 'rgba(64, 122, 230, 0.6)' },
      }),
    );

    expect(
      contrastOver(dark.tokens.colors.linkText, dark.tokens.colors.surface),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastOver(dark.tokens.focusRing.color, dark.tokens.colors.surface),
    ).toBeGreaterThanOrEqual(3);
  });
});

test.each([
  ['#ffffff', -20, '#ebebeb'],
  ['#fff', -20, '#ebebeb'],
  ['#fff8', -20, '#ebebeb88'],
  ['rebeccapurple', 20, 'color-mix(in srgb, rebeccapurple, white 7.84%)'],
  ['var(--brand)', -20, 'color-mix(in srgb, var(--brand), black 7.84%)'],
  ['var(--brand)', 0, 'var(--brand)'],
] as const)('adjusts %s by %s', (color, amount, expected) => {
  expect(adjustColor(color, amount)).toBe(expected);
});

test.each([
  ['fff', 'ffffff', [255, 255, 255, 1], [0, 0, 100, 1]],
  ['#fff', '#ffffff', [255, 255, 255, 1], [0, 0, 100, 1]],
  ['#fff0', '#ffffff00', [255, 255, 255, 0], [0, 0, 100, 0]],
  ['#000', '#000000', [0, 0, 0, 1], [0, 0, 0, 1]],
  ['#ccc', '#cccccc', [204, 204, 204, 1], [0, 0, 80, 1]],
] as const)('convert hex colors', (short, long, rgba, hsla) => {
  expect(hexToRGBA(short)).toEqual(rgba);
  expect(hexToRGBA(long)).toEqual(rgba);
  expect(hexToRGBA(short.toLocaleUpperCase())).toEqual(rgba);
  expect(hexToRGBA(long.toLocaleUpperCase())).toEqual(rgba);
  expect(hexToRGBA(short.toLocaleLowerCase())).toEqual(rgba);
  expect(hexToRGBA(long.toLocaleLowerCase())).toEqual(rgba);
  expect(hexToRGBA(short)).toEqual(hexToRGBA(long));
  expect(RGBAToHSLA(...hexToRGBA(short))).toEqual(hsla);
  expect(hexToHSLA(short)).toEqual(hsla);
});

test('hexToRGBA illegal', () => {
  expect(() => hexToRGBA('')).toThrow();
  expect(() => hexToRGBA('#ggg')).toThrow();
});

describe('<ThemeProvider />', () => {
  test('makes a dark theme only when dark mode is allowed', () => {
    // convertToDarkTheme copies the theme with JSON.stringify, which calls
    // toJSON.
    const copies = vi.fn(() => undefined);
    const theme = Object.assign(createTheme({}), { probe: { toJSON: copies } });

    const { rerender } = render(<ThemeProvider theme={theme}>a</ThemeProvider>);
    rerender(<ThemeProvider theme={theme}>b</ThemeProvider>);

    expect(copies).not.toHaveBeenCalled();

    rerender(
      <ThemeProvider theme={theme} allowDarkMode>
        c
      </ThemeProvider>,
    );

    expect(copies).toHaveBeenCalled();
  });

  test('applies a new theme prop in one commit and replaces a local choice', async () => {
    const first = createTheme({ colors: { primary: '#111111' } });
    const local = createTheme({ colors: { primary: '#222222' } });
    const next = createTheme({ colors: { primary: '#333333' } });
    const onRender = vi.fn();

    function CurrentTheme() {
      const { theme, setTheme } = useTheme();
      return (
        <button onClick={() => setTheme(local)}>
          {theme.tokens.colors.primary}
        </button>
      );
    }

    const view = (theme: typeof first) => (
      <Profiler id="theme" onRender={onRender}>
        <ThemeProvider theme={theme}>
          <CurrentTheme />
        </ThemeProvider>
      </Profiler>
    );
    const { rerender } = render(view(first));
    await userEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('button')).toHaveTextContent('#222222');

    const commitsBeforePropChange = onRender.mock.calls.length;
    rerender(view(next));

    expect(screen.getByRole('button')).toHaveTextContent('#333333');
    expect(onRender).toHaveBeenCalledTimes(commitsBeforePropChange + 1);

    rerender(view(first));

    expect(screen.getByRole('button')).toHaveTextContent('#111111');
  });

  test('default', () => {
    const theme = createTheme({
      colors: {
        base: '#ff0000',
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <h1>Hello World</h1>
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#ff0000',
    );
  });

  test('darkMode', async () => {
    const theme = createTheme({});

    render(
      <ThemeProvider theme={theme} allowDarkMode>
        <DarkModeSwitch />
      </ThemeProvider>,
    );

    expect(document.body).toHaveAttribute('data-mode', 'light');
    expect(document.documentElement).toHaveStyle({ colorScheme: 'light' });

    await userEvent.click(screen.getByRole('button'));

    expect(document.body).toHaveAttribute('data-mode', 'dark');
    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });

    await userEvent.click(screen.getByRole('button'));

    expect(document.body).toHaveAttribute('data-mode', 'light');
    expect(document.documentElement).toHaveStyle({ colorScheme: 'light' });
  });

  test('a dark theme gets a dark color-scheme without dark mode', () => {
    const theme = createTheme({ colors: { surface: '#06131c' } });

    const { unmount } = render(
      <ThemeProvider theme={theme}>
        <div />
      </ThemeProvider>,
    );

    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(document.querySelector('style[data-dmk-theme]')).toHaveTextContent(
      'color-scheme:dark;',
    );
    // `[data-mode='dark']` styles use the gray scale that only dark mode
    // flips. This theme keeps light grays, and Modal would get a light
    // background under its light text.
    expect(document.body).toHaveAttribute('data-mode', 'light');

    unmount();

    expect(document.body).not.toHaveAttribute('data-mode');
    expect(document.documentElement.style.colorScheme).toBe('');
  });

  test('a dark theme keeps a dark color-scheme when dark mode is turned off', async () => {
    const theme = createTheme({ colors: { surface: '#06131c' } });

    render(
      <ThemeProvider theme={theme} allowDarkMode>
        <DarkModeSwitch />
      </ThemeProvider>,
    );

    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(document.body).toHaveAttribute('data-mode', 'light');

    await userEvent.click(screen.getByRole('button'));

    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(document.body).toHaveAttribute('data-mode', 'dark');

    await userEvent.click(screen.getByRole('button'));

    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(document.body).toHaveAttribute('data-mode', 'light');
  });

  test('dark mode is data-mode dark, also when the dark theme keeps light grays', async () => {
    onTestFinished(() => window.localStorage.removeItem('dmk-dark-mode'));
    // `data-mode` says dark mode is on. `data-gray-scale` says if gray-05
    // is dark, for styles like the Modal background.
    const lightGrays = createTheme({
      colors: {
        surface: '#06131c',
        gray: { '05': '#f8fafc', 10: '#f1f5f9', 20: '#e2e8f0' },
      },
    });
    const { unmount } = render(
      <ThemeProvider
        theme={createTheme({})}
        darkTheme={lightGrays}
        allowDarkMode
      >
        <DarkModeSwitch />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByRole('button'));

    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(document.body).toHaveAttribute('data-mode', 'dark');
    expect(document.body).toHaveAttribute('data-gray-scale', 'light');

    unmount();

    expect(document.body).not.toHaveAttribute('data-gray-scale');

    // Dark mode is still on: the choice is saved.
    render(
      <ThemeProvider
        theme={createTheme({})}
        darkTheme={createTheme({ colors: { surface: '#06131c' } })}
        allowDarkMode
      >
        <DarkModeSwitch />
      </ThemeProvider>,
    );

    expect(document.body).toHaveAttribute('data-mode', 'dark');
    expect(document.body).toHaveAttribute('data-gray-scale', 'dark');

    await userEvent.click(screen.getByRole('button'));

    expect(document.body).toHaveAttribute('data-mode', 'light');
    expect(document.body).toHaveAttribute('data-gray-scale', 'light');
  });

  test('uses an explicitly supplied dark theme', async () => {
    const lightTheme = createTheme({ colors: { primary: '#111111' } });
    const darkTheme = createTheme({
      colors: { primary: '#eeeeee' },
      theme: { heroBackground: 'midnightblue' },
    });

    function Mode() {
      const { darkMode, setDarkMode, theme } = useTheme();
      return (
        <button onClick={() => setDarkMode(true)}>
          {`${darkMode}:${theme.tokens.colors.primary}`}
        </button>
      );
    }

    render(
      <ThemeProvider theme={lightTheme} darkTheme={darkTheme} allowDarkMode>
        <Mode />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('button')).toHaveTextContent('true:#eeeeee');
    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#eeeeee');
    expect(
      document.documentElement.style.getPropertyValue(
        '--theme-hero-background',
      ),
    ).toBe('midnightblue');
  });

  test('updates breakpoints after setTheme', async () => {
    const first = createTheme({ breakpoints: ['(min-width: 0px)'] });
    const second = createTheme({
      breakpoints: ['(min-width: 0px)', '(min-width: 600px)'],
    });

    function ChangeTheme() {
      const { setTheme } = useTheme();
      const breakpoints = useBreakpoints();
      return (
        <button onClick={() => setTheme(second)}>{breakpoints.length}</button>
      );
    }

    render(
      <ThemeProvider theme={first}>
        <ChangeTheme />
      </ThemeProvider>,
    );

    expect(screen.getByRole('button')).toHaveTextContent('1');

    await userEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('button')).toHaveTextContent('2');
  });

  test('emits theme variables in server markup', () => {
    const markup = renderToString(
      <ThemeProvider theme={createTheme({ colors: { primary: '#123456' } })}>
        <div>Content</div>
      </ThemeProvider>,
    );

    expect(markup).toContain('--colors-primary:#123456;');
    expect(markup).toContain('data-dmk-theme');
  });

  test('does not expose or apply dark mode when it is not allowed', async () => {
    function DarkModeValue() {
      const [darkMode, setDarkMode] = useDarkMode();
      return (
        <button onClick={() => setDarkMode(true)}>{String(darkMode)}</button>
      );
    }

    render(
      <ThemeProvider>
        <DarkModeValue />
      </ThemeProvider>,
    );

    await userEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('button')).toHaveTextContent('false');
    expect(document.body).toHaveAttribute('data-mode', 'light');
  });

  test('restores global theme state on unmount', () => {
    const root = document.documentElement;
    root.style.setProperty('--colors-primary', 'hotpink', 'important');
    root.style.setProperty('color-scheme', 'normal', 'important');
    document.body.setAttribute('data-mode', 'system');
    document.body.setAttribute('data-gray-scale', 'custom');

    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', '#123456');
    document.head.appendChild(meta);

    const theme = createTheme({
      colors: { primary: '#abcdef' },
      custom: { accent: 'gold' },
    });
    const { unmount } = render(
      <ThemeProvider theme={theme}>
        <div />
      </ThemeProvider>,
    );

    expect(root.style.getPropertyValue('--colors-primary')).toBe('#abcdef');
    expect(root.style.getPropertyPriority('--colors-primary')).toBe('');
    expect(root.style.getPropertyValue('--custom-accent')).toBe('gold');
    expect(root.style.getPropertyValue('color-scheme')).toBe('light');
    expect(root.style.getPropertyPriority('color-scheme')).toBe('');
    expect(document.body).toHaveAttribute('data-mode', 'light');
    expect(document.body).toHaveAttribute('data-gray-scale', 'light');
    expect(meta).toHaveAttribute('content', '#ffffff');

    unmount();

    expect(root.style.getPropertyValue('--colors-primary')).toBe('hotpink');
    expect(root.style.getPropertyPriority('--colors-primary')).toBe(
      'important',
    );
    expect(root.style.getPropertyValue('--custom-accent')).toBe('');
    expect(root.style.getPropertyValue('color-scheme')).toBe('normal');
    expect(root.style.getPropertyPriority('color-scheme')).toBe('important');
    expect(document.body).toHaveAttribute('data-mode', 'system');
    expect(document.body).toHaveAttribute('data-gray-scale', 'custom');
    expect(meta).toHaveAttribute('content', '#123456');

    root.style.removeProperty('--colors-primary');
    root.style.removeProperty('color-scheme');
    document.body.removeAttribute('data-mode');
    document.body.removeAttribute('data-gray-scale');
    meta.remove();
  });

  test('keeps the active provider when another provider unmounts', () => {
    const first = render(
      <ThemeProvider
        theme={createTheme({
          colors: { primary: '#111111', base: '#333333' },
        })}
      >
        <div />
      </ThemeProvider>,
    );
    const second = render(
      <ThemeProvider
        theme={createTheme({
          colors: { primary: '#222222', base: '#444444' },
        })}
      >
        <div />
      </ThemeProvider>,
    );

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#222222');

    first.unmount();

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#222222');

    second.unmount();

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('');
  });

  test('restores the preceding provider when the active one unmounts', () => {
    const first = render(
      <ThemeProvider
        theme={createTheme({
          colors: { primary: '#111111', base: '#333333' },
        })}
      >
        <div />
      </ThemeProvider>,
    );
    const second = render(
      <ThemeProvider
        theme={createTheme({
          colors: { primary: '#222222', base: '#444444' },
        })}
      >
        <div />
      </ThemeProvider>,
    );

    second.unmount();

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#111111');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#333333',
    );

    first.unmount();
  });

  test('uses the inner provider in a nested tree', () => {
    render(
      <ThemeProvider theme={createTheme({ colors: { primary: '#111111' } })}>
        <ThemeProvider theme={createTheme({ colors: { primary: '#222222' } })}>
          <div />
        </ThemeProvider>
      </ThemeProvider>,
    );

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#222222');
  });

  test('does not let an inactive outer provider probe the inner provider variables', () => {
    const outerFirst = createTheme({
      colors: {
        base: 'var(--colors-primary)',
        primary: '#aa0000',
        secondary: '#111111',
      },
    });
    const outerSecond = createTheme({
      colors: {
        base: 'var(--colors-primary)',
        primary: '#aa0000',
        secondary: '#222222',
      },
    });
    const inner = createTheme({
      colors: { primary: '#0000bb', base: '#0000bb' },
    });

    const { rerender } = render(
      <ThemeProvider theme={outerFirst}>
        <ThemeProvider theme={inner}>
          <div />
        </ThemeProvider>
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#0000bb',
    );

    rerender(
      <ThemeProvider theme={outerSecond}>
        <ThemeProvider theme={inner}>
          <div />
        </ThemeProvider>
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#0000bb',
    );

    rerender(
      <ThemeProvider theme={outerSecond}>
        <div />
      </ThemeProvider>,
    );

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#aa0000');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#aa0000',
    );
  });

  test('converts a named base color to hex for the meta tag', () => {
    render(
      <ThemeProvider theme={createTheme({ colors: { base: 'rebeccapurple' } })}>
        <div />
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#663399',
    );
  });

  test.each([
    ['oklch(0.32 0.09 285)', '#2f2a5e'],
    ['oklch(0.32 0.09 285 / 0.5)', '#2f2a5e80'],
    ['oklch(0.5 0 none)', '#636363'],
    ['rgb(255 0 0)', '#ff0000'],
    ['rgb(255 0 0 / 50%)', '#ff000080'],
    ['hsl(210 50% 40%)', '#336699'],
    ['oklab(0.5 0 0)', '#636363'],
    ['color(srgb 1 0 0)', '#ff0000'],
    ['#f00', '#ff0000'],
  ])(
    'converts %s base color directly for the meta tag without probing the DOM',
    (base, expected) => {
      const getComputedStyleSpy = vi.spyOn(window, 'getComputedStyle');
      try {
        render(
          <ThemeProvider theme={createTheme({ colors: { base } })}>
            <div />
          </ThemeProvider>,
        );

        expect(
          document.querySelector('meta[name="theme-color"]'),
        ).toHaveAttribute('content', expected);
        expect(getComputedStyleSpy).not.toHaveBeenCalled();
      } finally {
        getComputedStyleSpy.mockRestore();
      }
    },
  );

  test.each([
    ['oklch(0.32 0.09 285)', '#2f2a5e'],
    ['oklch(0.5 0 none)', '#636363'],
    ['rgb(255 0 0)', '#ff0000'],
    ['color(srgb 1 0 0)', '#ff0000'],
  ])(
    'parses modern computed background colors (%s) for unresolved base colors',
    (computedColor, expected) => {
      const getComputedStyleSpy = vi
        .spyOn(window, 'getComputedStyle')
        .mockReturnValue({
          backgroundColor: computedColor,
        } as CSSStyleDeclaration);
      try {
        render(
          <ThemeProvider
            theme={createTheme({ colors: { base: 'var(--brand)' } })}
          >
            <div />
          </ThemeProvider>,
        );

        expect(
          document.querySelector('meta[name="theme-color"]'),
        ).toHaveAttribute('content', expected);
      } finally {
        getComputedStyleSpy.mockRestore();
      }
    },
  );

  test('does not fall back to #ffffff when a probed color cannot be parsed', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', '#123456');
    document.head.appendChild(meta);

    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockReturnValue({
        backgroundColor: 'color(display-p3 1 0 0)',
      } as CSSStyleDeclaration);
    try {
      const { unmount } = render(
        <ThemeProvider
          theme={createTheme({ colors: { base: 'var(--brand)' } })}
        >
          <div />
        </ThemeProvider>,
      );

      expect(meta).toHaveAttribute('content', '#123456');

      unmount();
    } finally {
      getComputedStyleSpy.mockRestore();
      meta.remove();
    }
  });

  test('keeps the meta tag color when another token changes on a probed base color', () => {
    const first = createTheme({
      colors: { base: 'hwb(270 20% 40%)', primary: '#111111' },
    });
    const second = createTheme({
      colors: { base: 'hwb(270 20% 40%)', primary: '#222222' },
    });

    const { rerender } = render(
      <ThemeProvider theme={first}>
        <div />
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#663399',
    );

    rerender(
      <ThemeProvider theme={second}>
        <div />
      </ThemeProvider>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#663399',
    );
  });

  test('removes the probe element if getComputedStyle throws', () => {
    const childCountBefore = document.body.children.length;
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation(() => {
        throw new Error('computed style failed');
      });
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    try {
      expect(() =>
        render(
          <ThemeProvider
            theme={createTheme({ colors: { base: 'currentcolor' } })}
          >
            <div />
          </ThemeProvider>,
        ),
      ).toThrow('computed style failed');
      // Only Testing Library's mount container was added; no probe div leaked.
      expect(document.body.children.length).toBe(childCountBefore + 1);
    } finally {
      getComputedStyleSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    }
  });

  test('can skip the CSS variables', () => {
    const { container } = render(
      <ThemeProvider
        theme={createTheme({ colors: { primary: '#123456' } })}
        injectCssCustomProperties={false}
        respectDefaultDarkMode
      >
        <div />
      </ThemeProvider>,
    );

    expect(container.querySelector('style[data-dmk-theme]')).toBeNull();
    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('');
    expect(
      document.documentElement.style.getPropertyValue('--theme-color'),
    ).not.toBe('');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  test('leaves the default breakpoints to styles.css', () => {
    const { container } = render(
      <ThemeProvider theme={createTheme({})}>
        <div />
      </ThemeProvider>,
    );

    expect(container.querySelector('style[data-dmk-breakpoints]')).toBeNull();

    // Without whitespace and comments, the CSS file is the same CSS.
    const scss = readFileSync(join(__dirname, '_breakpoints.scss'), 'utf8');

    expect(scss.replace(/\/\/.*/g, '').replace(/\s/g, '')).toBe(
      breakpointsCss(createTheme({}).breakpoints).replace(/\s/g, ''),
    );
  });

  test('renders the CSS for other breakpoints with nonce', () => {
    const breakpoints = ['all', 'screen and (min-width: 400px)'];
    const { container } = render(
      <ThemeProvider
        theme={createTheme({ breakpoints })}
        injectCssCustomProperties={false}
        nonce="bp-nonce"
      >
        <div />
      </ThemeProvider>,
    );

    const style = container.querySelector('style[data-dmk-breakpoints]');

    expect(style).toHaveTextContent(breakpointsCss(breakpoints));
    expect(style).toHaveAttribute('nonce', 'bp-nonce');
  });

  test('nested provider with injectCssCustomProperties={false} keeps outer CSS variables', () => {
    render(
      <ThemeProvider theme={createTheme({ colors: { primary: '#123456' } })}>
        <ThemeProvider
          theme={createTheme({ colors: { primary: '#abcdef' } })}
          injectCssCustomProperties={false}
        >
          <div />
        </ThemeProvider>
      </ThemeProvider>,
    );

    expect(
      document.documentElement.style.getPropertyValue('--colors-primary'),
    ).toBe('#123456');
  });

  test('works in strict mode', () => {
    render(
      <StrictMode>
        <ThemeProvider theme={createTheme({ colors: { base: '#ff0000' } })}>
          <div />
        </ThemeProvider>
      </StrictMode>,
    );

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#ff0000',
    );
  });
});

test('useTheme without a provider gives the default theme', async () => {
  function Defaults() {
    const { theme, setTheme, darkMode, setDarkMode } = useTheme();
    return (
      <button
        onClick={() => {
          setTheme(createTheme({}));
          setDarkMode(true);
        }}
      >
        {`${theme.id}:${darkMode}`}
      </button>
    );
  }

  render(<Defaults />);
  await userEvent.click(screen.getByRole('button'));

  expect(screen.getByRole('button')).toHaveTextContent('dmk-default:false');
});

test('picks white text on a mid gray surface', () => {
  const theme = createTheme({ colors: { surface: '#747474' } });

  expect(theme.tokens.colors.primaryText).toBe('#fff');
});

test.each([
  ['rgb(255, 0, 0)', '#ff0000'],
  ['rgb(100%, 0%, 0%)', '#ff0000'],
  ['rgba(255, 0, 0, 1)', '#ff0000'],
  ['rgba(255, 0, 0, 0.5)', '#ff000080'],
  ['rgb(255 0 0)', '#ff0000'],
  ['rgb(255 0% 0%)', '#ff0000'],
  ['rgb(127.5 .5 0)', '#800100'],
  ['rgb(2.55e2 0 0 / 5e-1)', '#ff000080'],
  ['rgb(none 0 255)', '#0000ff'],
  ['rgb(255 0 0 / 0.5)', '#ff000080'],
  ['rgb(255 0 0 / 50%)', '#ff000080'],
  ['rgb(100% 0% 0%)', '#ff0000'],
  ['rgba(300, -10, 0, 1.5)', '#ff0000'],
  ['rgba(255, 0, 0, -0.5)', '#ff000000'],
  ['hsl(0 100% 50%)', '#ff0000'],
  ['hsl(0 100 50)', '#ff0000'],
  ['hsla(0, 100%, 50%, 0.5)', '#ff000080'],
  ['hsl(0.5turn 100% 50%)', '#00ffff'],
  ['hsl(200grad 100% 50%)', '#00ffff'],
  ['hsl(3.141592653589793rad 100% 50%)', '#00ffff'],
  ['hsl(-120 100% 50%)', '#0000ff'],
  ['hsl(none 0% 50%)', '#808080'],
  ['oklch(0.32 0.09 285)', '#2f2a5e'],
  ['oklch(0.32 0.09 285deg)', '#2f2a5e'],
  ['oklch(0.32 0.09 285 / 0.5)', '#2f2a5e80'],
  ['oklch(0.5 0 none)', '#636363'],
  ['oklch(50% -0.1 0.5turn)', '#636363'],
  ['oklch(1 0.2 30)', '#ffffff'],
  ['oklch(0 0.2 30)', '#000000'],
  ['oklch(1 0.2 30 / 0.5)', '#ffffff80'],
  ['oklch(0 0.2 30 / 0.5)', '#00000080'],
  ['oklab(0.5 0 0)', '#636363'],
  ['oklab(0.5 0 0 / 50%)', '#63636380'],
  ['oklab(1 0.2 0.1)', '#ffffff'],
  ['oklab(0 0.2 0.1)', '#000000'],
  ['oklab(1 0.2 0.1 / 0.5)', '#ffffff80'],
  ['color(srgb 1 0 0)', '#ff0000'],
  ['color(srgb 100% 0% 0% / 50%)', '#ff000080'],
  ['#f00', '#ff0000'],
  ['  #ff000080  ', '#ff000080'],
  ['#xyz', '#ffffff'],
  ['fade', '#ffffff'],
  ['transparent', '#00000000'],
  ['White', '#ffffff'],
  ['rebeccapurple', '#663399'],
  ['currentcolor', '#ffffff'],
  ['', '#ffffff'],
  ['color(display-p3 1 0 0)', '#ffffff'],
  ['color(srgb 1 0)', '#ffffff'],
  ['rgb()', '#ffffff'],
  ['rgb(255., 0, 0)', '#ffffff'],
  ['rgb(0. 0 0)', '#ffffff'],
  ['rgb(255, 0%, 0%)', '#ffffff'],
  ['rgb(100%, 0, 0)', '#ffffff'],
  ['rgb(none, 0, 255)', '#ffffff'],
  ['rgba(255, 0, 0, none)', '#ffffff'],
  ['hsl(none, 0%, 50%)', '#ffffff'],
  ['hsl(0, 100, 50%)', '#ffffff'],
  ['hsl(0, 100%, 50)', '#ffffff'],
  ['rgb(255px, 0, 0)', '#ffffff'],
  ['rgb(255, 0)', '#ffffff'],
  ['rgb(255, 0, 0, 0.5, 1)', '#ffffff'],
  ['rgb(255, 0, 0, )', '#ffffff'],
  ['rgb(255, 0 0)', '#ffffff'],
  ['rgb(255, 0, 0 / 0.5)', '#ffffff'],
  ['rgb(255 0 0 /)', '#ffffff'],
  ['rgb(255 0 0 / 0.5 1)', '#ffffff'],
  ['rgb(255 0 / 0.5)', '#ffffff'],
  ['rgb(255 0 / 0 / 0.5)', '#ffffff'],
  ['oklch(0.32, 0.09, 285)', '#ffffff'],
  ['oklch(0.32 0.09 285px)', '#ffffff'],
  ['oklch(0 foo 30)', '#ffffff'],
  ['oklch(0 0.2 baddeg)', '#ffffff'],
  ['oklch(-1e999 0.2 30)', '#ffffff'],
])('RGBAToHex(%s)', (input, expected) => {
  expect(RGBAToHex(input)).toBe(expected);
});

test('RGBAToHex rejects a long malformed number channel without backtracking', () => {
  const start = performance.now();

  expect(RGBAToHex(`rgb(${'1'.repeat(50_000)}x 0 0)`)).toBe('#ffffff');
  expect(performance.now() - start).toBeLessThan(200);
});

test('RGBAToHSLA keeps the hue positive', () => {
  expect(RGBAToHSLA(255, 0, 128, 1)).toEqual([330, 100, 50, 1]);
});

test('isDarkTheme tells dark themes from light ones by the surface', () => {
  expect(isDarkTheme(createTheme({}))).toBe(false);
  expect(isDarkTheme(createTheme({ colors: { surface: '#06131c' } }))).toBe(
    true,
  );
  expect(isDarkTheme(convertToDarkTheme(createTheme({})))).toBe(true);
  // A color that cannot be read counts as light.
  expect(isDarkTheme(createTheme({ colors: { surface: 'var(--page)' } }))).toBe(
    false,
  );
});

test.each(['transparent', '#00000000', 'rgb(0 0 0 / 0)'])(
  'a see-through surface (%s) counts as unknown, like var()',
  (surface) => {
    const theme = createTheme({ colors: { surface } });
    const unknown = createTheme({ colors: { surface: 'var(--page)' } });

    expect(isDarkTheme(theme)).toBe(false);
    expect(isDarkTheme({ tokens: { colors: { surface } } } as Theme)).toBe(
      false,
    );

    const { surface: _, ...colors } = theme.tokens.colors;
    const { surface: __, ...unknownColors } = unknown.tokens.colors;

    expect(colors).toEqual(unknownColors);
    expect(theme.tokens.colors.surface).toBe(surface);

    // Also in dark mode: no colors are measured against it.
    const dark = convertToDarkTheme(theme);
    const unknownDark = convertToDarkTheme(unknown);

    for (const key of [
      'dangerText',
      'warningText',
      'successText',
      'infoText',
      'linkText',
    ] as const) {
      expect(dark.tokens.colors[key]).toBe(unknownDark.tokens.colors[key]);
    }

    expect(dark.tokens.colors.selection).toEqual(
      unknownDark.tokens.colors.selection,
    );
    expect(dark.tokens.focusRing).toEqual(unknownDark.tokens.focusRing);
  },
);

test('reads CSS color names, like other color formats', () => {
  expect(isDarkTheme(createTheme({ colors: { surface: 'black' } }))).toBe(true);
  expect(
    isDarkTheme(createTheme({ colors: { surface: 'MidnightBlue' } })),
  ).toBe(true);
  expect(isDarkTheme(createTheme({ colors: { surface: 'white' } }))).toBe(
    false,
  );
  expect(
    createTheme({ colors: { surface: 'black' } }).tokens.colors.primaryText,
  ).toBe('#f8fafc');

  // Only colors are converted, not an id or a font with the name of a color.
  const named = convertToDarkTheme(
    createTheme({ id: 'olive', fonts: { base: 'Tomato' } }),
  );

  expect(named.id).toBe('olive');
  expect(named.tokens.fonts.base).toBe('Tomato');

  // Dark mode turns a white page dark, under the light text it gets.
  const dark = convertToDarkTheme(
    createTheme({ colors: { surface: 'white' } }),
  );

  expect(dark.tokens.colors.surface).toBe('#121212');
  expect(
    contrast(dark.tokens.colors.primaryText, dark.tokens.colors.surface),
  ).toBeGreaterThanOrEqual(7);
});

describe('Hero backgrounds in automatic dark mode', () => {
  function dark(heroBackground: string) {
    const definition = {
      theme: { heroBackground },
      custom: { heroBackground },
    };
    return convertToDarkTheme<typeof definition>(createTheme(definition))
      .tokens;
  }

  test.each([
    ['white', '#fff'],
    ['gold', '#ffd700'],
  ])('keeps the heading and description readable on %s and %s', (name, hex) => {
    const { colors, theme, custom } = dark(name);

    expect(theme.heroBackground).toBe(dark(hex).theme.heroBackground);

    for (const text of [colors.primaryText, colors.gray[60]]) {
      expect(contrast(text, theme.heroBackground)).toBeGreaterThanOrEqual(4.5);
    }

    expect(custom.heroBackground).toBe(name);
  });

  test('converts named gradient stops like their hex equivalents', () => {
    const named = dark('linear-gradient(white, whitesmoke)');
    const hex = dark('linear-gradient(#fff, #f5f5f5)');

    expect(named.theme.heroBackground).toBe(hex.theme.heroBackground);
    expect(named.theme.heroBackground).toBe(
      'linear-gradient(#121212, #181818)',
    );
  });

  test.each([
    'url("/art.svg#face")',
    "url('/art(white).svg#face')",
    'url(/art.svg#face)',
    'url("data:image/svg+xml,%3Csvg%20fill=%27white%27%3E%3C/svg%3E#face")',
  ])('preserves %s while darkening the next layer', (url) => {
    const { theme } = dark(`${url}, linear-gradient(#fff, #eee)`);

    expect(theme.heroBackground).toBe(
      `${url}, linear-gradient(#121212, #1d1d1d)`,
    );
  });

  test('keeps custom property names and transparent gradient stops', () => {
    const { theme } = dark('radial-gradient(var(--white, white), transparent)');

    expect(theme.heroBackground).toBe(
      'radial-gradient(var(--white, #121212), transparent)',
    );
  });

  test('uses the same readable gold in a gradient and preserves the overlay opacity', () => {
    const { theme } = dark('linear-gradient(gold 25%, rgb(255 255 255 / 50%))');

    expect(theme.heroBackground).toBe(
      `linear-gradient(${dark('gold').theme.heroBackground} 25%, #12121280)`,
    );
  });

  test('keeps a dark background and leaves unresolved CSS variables alone', () => {
    const { theme } = dark('linear-gradient(#101010, var(--brand-white))');

    expect(theme.heroBackground).toBe(
      'linear-gradient(#101010, var(--brand-white))',
    );
  });
});

describe('server rendering with dark mode', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  // Puts the server HTML in the page and runs its scripts, like the browser
  // does before the JavaScript of the app has loaded.
  function loadServerHtml(element: ReactElement) {
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    document.body.appendChild(container);
    for (const serverScript of container.querySelectorAll('script')) {
      const script = document.createElement('script');

      for (const { name, value } of serverScript.attributes) {
        script.setAttribute(name, value);
      }
      script.textContent = serverScript.textContent;
      serverScript.replaceWith(script);
    }
    const style = container.querySelector('style')!;
    const sheet = () => style.sheet!;
    const rules = () => Array.from(sheet().cssRules, (rule) => rule.cssText);
    return { container, rules, sheet };
  }

  const surface = (css: string) =>
    css.match(/--colors-surface: ?([^;]+);/)?.[1];
  const light = createTheme({});
  const dark = convertToDarkTheme(light);

  const media = (rule: CSSRule) => (rule as CSSMediaRule).media.mediaText;

  test('has the dark colors in a media query with respectDefaultDarkMode', () => {
    const { container, rules, sheet } = loadServerHtml(
      <ThemeProvider theme={light} allowDarkMode respectDefaultDarkMode>
        <div />
      </ThemeProvider>,
    );

    // Light by default, and dark when the system is in dark mode
    expect(rules().map(surface)).toEqual([
      light.tokens.colors.surface,
      dark.tokens.colors.surface,
    ]);
    expect(rules()[0]).toContain('color-scheme: light');
    expect(media(sheet().cssRules[1])).toBe('(prefers-color-scheme: dark)');
    expect(rules()[1]).toContain('color-scheme: dark');

    container.remove();
  });

  test('a dark theme has a dark color-scheme in the server HTML', () => {
    const darkTheme = createTheme({ colors: { surface: '#06131c' } });

    expect(
      renderToString(
        <ThemeProvider theme={darkTheme}>
          <div />
        </ThemeProvider>,
      ),
    ).toContain('color-scheme:dark;');

    const { container, rules } = loadServerHtml(
      <ThemeProvider theme={darkTheme} allowDarkMode respectDefaultDarkMode>
        <div />
      </ThemeProvider>,
    );

    expect(rules()[0]).toContain('color-scheme: dark');
    expect(rules()[1]).toContain('color-scheme: dark');

    container.remove();
  });

  test('never uses the dark colors by itself without respectDefaultDarkMode', () => {
    const { container, sheet } = loadServerHtml(
      <ThemeProvider theme={light} allowDarkMode>
        <div />
      </ThemeProvider>,
    );

    expect(media(sheet().cssRules[1])).toBe('not all');

    container.remove();
  });

  test('shows a saved dark choice before hydration, and hydrates', async () => {
    window.localStorage.setItem('dmk-dark-mode', 'true');
    const consoleError = vi.spyOn(console, 'error');
    const element = (
      <ThemeProvider theme={light} allowDarkMode>
        <DarkModeSwitch />
      </ThemeProvider>
    );
    const { container, rules } = loadServerHtml(element);

    // The script added a copy of the dark rule after the others
    expect(rules().map(surface)).toEqual([
      light.tokens.colors.surface,
      dark.tokens.colors.surface,
      dark.tokens.colors.surface,
    ]);
    expect(rules()[2]).toMatch(/^:root/);
    expect(rules()[2]).toContain('color-scheme: dark');

    const onRecoverableError = vi.fn();
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError }),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.querySelector('script')).toBeNull();
    expect(rules().map(surface)).toEqual([dark.tokens.colors.surface]);
    expect(document.documentElement).toHaveStyle({ colorScheme: 'dark' });
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');

    act(() => root.unmount());
    container.remove();
  });

  test('shows a saved light choice before hydration', () => {
    window.localStorage.setItem('dmk-dark-mode', 'false');
    const { container, rules } = loadServerHtml(
      <ThemeProvider theme={light} allowDarkMode respectDefaultDarkMode>
        <div />
      </ThemeProvider>,
    );

    // The copy of the light rule comes after the media query, so it wins
    // when the system is in dark mode
    expect(rules().map(surface)).toEqual([
      light.tokens.colors.surface,
      dark.tokens.colors.surface,
      light.tokens.colors.surface,
    ]);
    expect(rules()[2]).toContain('color-scheme: light');

    container.remove();
  });

  test.each([
    ['a saved dark choice', 'true', false, 'dark', 'light'],
    // matchMedia is false in the tests, so the system is in light mode
    ['the system setting', null, true, 'light', 'dark'],
  ])(
    'does not apply the server guess to the page while hydrating, with %s',
    async (_, saved, respectDefaultDarkMode, mode, otherMode) => {
      if (saved != null) {
        window.localStorage.setItem('dmk-dark-mode', saved);
      }
      const element = (
        <ThemeProvider
          theme={light}
          allowDarkMode
          respectDefaultDarkMode={respectDefaultDarkMode}
        >
          <div />
        </ThemeProvider>
      );
      const { container } = loadServerHtml(element);
      const colorSchemes: string[] = [];
      const setProperty = CSSStyleDeclaration.prototype.setProperty;
      vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty').mockImplementation(
        function (this: CSSStyleDeclaration, property, value, priority) {
          if (
            this === document.documentElement.style &&
            property === 'color-scheme'
          ) {
            colorSchemes.push(value!);
          }
          setProperty.call(this, property, value, priority);
        },
      );

      const root = await act(async () => hydrateRoot(container, element));

      expect(colorSchemes).toContain(mode);
      expect(colorSchemes).not.toContain(otherMode);

      act(() => root.unmount());
      container.remove();
    },
  );

  test('hydrates without a saved choice', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const element = (
      <ThemeProvider theme={light} allowDarkMode respectDefaultDarkMode>
        <div />
      </ThemeProvider>
    );
    const { container, rules } = loadServerHtml(element);

    expect(rules()).toHaveLength(2);

    const onRecoverableError = vi.fn();
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError }),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    // matchMedia is false in the tests, so the system is in light mode
    expect(rules().map(surface)).toEqual([light.tokens.colors.surface]);

    act(() => root.unmount());
    container.remove();
  });

  test('renders light mode on the server, and follows the system after hydration', async () => {
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    function Mode() {
      const [darkMode] = useDarkMode();
      return <p>{darkMode ? 'dark' : 'light'}</p>;
    }
    const element = (
      <ThemeProvider theme={light} allowDarkMode respectDefaultDarkMode>
        <Mode />
        <DarkModeSwitch />
      </ThemeProvider>
    );

    // The server cannot know the system setting
    const html = renderToString(element);

    expect(html).toContain('<p>light</p>');
    expect(html).toContain('aria-pressed="false"');

    const { container } = loadServerHtml(element);
    const onRecoverableError = vi.fn();
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError }),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(screen.getByText('dark')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');

    act(() => root.unmount());
    container.remove();
  });

  test('puts the nonce on the style and the script, and hydrates', async () => {
    window.localStorage.setItem('dmk-dark-mode', 'true');
    const consoleError = vi.spyOn(console, 'error');
    const element = (
      <ThemeProvider theme={light} allowDarkMode nonce="abc123">
        <div />
      </ThemeProvider>
    );
    const html = renderToString(element);

    expect(html).toContain('<style data-dmk-theme="" nonce="abc123">');
    expect(html).toContain('<script nonce="abc123">');

    const { container, rules } = loadServerHtml(element);
    const onRecoverableError = vi.fn();
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError }),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.querySelector('style')).toHaveAttribute('nonce', 'abc123');
    expect(rules().map(surface)).toEqual([dark.tokens.colors.surface]);

    act(() => root.unmount());
    container.remove();
  });

  test('has no script without dark mode', () => {
    expect(
      renderToString(
        <ThemeProvider theme={light}>
          <div />
        </ThemeProvider>,
      ),
    ).not.toContain('<script');
    expect(
      renderToString(
        <ThemeProvider
          theme={light}
          allowDarkMode
          injectCssCustomProperties={false}
        >
          <div />
        </ThemeProvider>,
      ),
    ).not.toContain('<script');
  });

  test('a closing tag in the CSS cannot break the server HTML', () => {
    const theme = createTheme({
      fonts: { base: "'</style></script><b>x</b>'" },
    });
    window.localStorage.setItem('dmk-dark-mode', 'true');
    const { container, rules } = loadServerHtml(
      <ThemeProvider theme={theme} allowDarkMode>
        <div />
      </ThemeProvider>,
    );

    expect(container.querySelector('b')).toBeNull();
    expect(rules()).toHaveLength(3);

    container.remove();
  });
});

describe('status text colors', () => {
  const colors = (theme: Theme) => theme.tokens.colors;

  test('are the status colors when those are readable', () => {
    const theme = createTheme({
      colors: {
        danger: '#991b1b',
        warning: '#78350f',
        success: '#14532d',
        info: '#0c4a6e',
      },
    });

    expect(colors(theme).dangerText).toBe('#991b1b');
    expect(colors(theme).warningText).toBe('#78350f');
    expect(colors(theme).successText).toBe('#14532d');
    expect(colors(theme).infoText).toBe('#0c4a6e');
  });

  test('are made darker until they are readable on the surface and a tint', () => {
    const theme = createTheme({});

    expect(colors(theme).dangerText).toBe('#af1738');
    expect(colors(theme).warningText).toBe('#8f5d06');
    expect(colors(theme).successText).toBe('#116a32');
    expect(colors(theme).infoText).toBe('#036092');
  });

  test('keep the hue of a pale color instead of turning gray', () => {
    const light = createTheme({
      colors: { danger: '#f25f5c', surface: '#e0e5ec', primaryText: '#3d4756' },
    });

    expect(colors(light).dangerText).toBe('#ac100e');
  });

  test('are made lighter on a dark surface', () => {
    const theme = createTheme({
      colors: { info: '#1e3a8a', surface: '#0b0f17', primaryText: '#e5e7eb' },
    });

    expect(colors(theme).infoText).toBe('#5f81dc');
  });

  test('are black or white when nothing else is readable', () => {
    // No color is 4.5:1 on both #777 and the tint of the status color on it
    const dark = createTheme({
      colors: { danger: '#000000', surface: '#777777' },
    });
    // Black is 4.4:1 on the tint here, white is less
    const light = createTheme({
      colors: { danger: '#616161', surface: '#797979' },
    });

    expect(colors(dark).dangerText).toBe('#ffffff');
    expect(colors(light).dangerText).toBe('#000000');
  });

  test('are readable when the text color is a CSS variable', () => {
    const theme = createTheme({
      colors: {
        warning: '#ffff00',
        surface: '#ffffff',
        primaryText: 'var(--ink)',
      },
    });
    const { warningText, warning, surface } = colors(theme);

    expect(alertContrast(warningText, warning, surface)).toBeGreaterThan(4.5);
  });

  test('are readable when the status color is see-through', () => {
    const theme = createTheme({
      colors: { info: 'rgba(0, 0, 0, 0.2)', surface: '#ffffff' },
    });
    const { infoText } = colors(theme);

    expect(infoText).toMatch(/^#[0-9a-f]{6}$/);
    // The tint is 20% black, seen through at 25%
    expect(alertContrast(infoText, '#cccccc', '#ffffff')).toBeGreaterThan(4.5);
  });

  test('keep a see-through status color that is readable', () => {
    const theme = createTheme({
      colors: { info: 'rgba(0, 0, 0, 0.9)', surface: '#ffffff' },
    });

    expect(colors(theme).infoText).toBe('#191919');
  });

  test('a black status color gets lighter on a dark surface', () => {
    const theme = createTheme({
      colors: { danger: '#000000', surface: '#111111' },
    });
    const { dangerText, danger, surface } = colors(theme);

    expect(alertContrast(dangerText, danger, surface)).toBeGreaterThan(4.5);
  });

  test('can be white on a mid-gray surface', () => {
    const theme = createTheme({
      colors: { warning: '#f0f0f0', surface: '#4e4e4e' },
    });
    const { warningText, warning, surface } = colors(theme);

    expect(warningText).toBe('#ffffff');
    expect(alertContrast(warningText, warning, surface)).toBeGreaterThan(4.5);
  });

  test('a text color set by the theme is readable on the tint in dark mode', () => {
    const light = createTheme({
      colors: {
        surface: '#bbbbbb',
        warning: '#ffff00',
        warningText: '#444444',
      },
    });
    const dark = colors(convertToDarkTheme(light));

    expect(
      alertContrast(dark.warningText, dark.warning, dark.surface),
    ).toBeGreaterThan(4.5);
  });

  test('are the status colors when a color cannot be read', () => {
    const theme = createTheme({ colors: { danger: 'var(--red)' } });

    expect(colors(theme).dangerText).toBe('var(--red)');
  });

  test('follow the dark status colors in automatic dark mode', () => {
    const light = createTheme({
      colors: {
        danger: '#f25f5c',
        warning: '#ebcb8b',
        surface: '#e0e5ec',
        primaryText: '#3d4756',
      },
    });
    const dark = colors(convertToDarkTheme(light));

    expect(dark.warningText).toBe(dark.warning);
    // The dark danger color is a bit too dark on its tint, so it gets lighter
    expect(dark.dangerText).not.toBe(colors(light).dangerText);
    expect(
      alertContrast(dark.dangerText, dark.danger, dark.surface),
    ).toBeGreaterThan(4.5);
  });

  test('are left out in dark mode when a theme from an older version has none', () => {
    const light = createTheme({});
    const { warningText: _, ...oldColors } = light.tokens.colors;
    const dark = colors(
      convertToDarkTheme({
        ...light,
        tokens: { ...light.tokens, colors: oldColors },
      } as typeof light),
    );

    expect(dark.warningText).toBeUndefined();
    expect(dark.dangerText).toMatch(/^#/);
  });

  test('a text color set by the theme is still adjusted in dark mode when the status color is a variable', () => {
    const light = createTheme({
      colors: { warning: 'var(--yellow)', warningText: '#444444' },
    });
    const dark = colors(convertToDarkTheme(light));

    expect(
      alertContrast(dark.warningText, dark.surface, dark.surface),
    ).toBeGreaterThan(4.5);
  });

  test('can be set, and are only adjusted in automatic dark mode', () => {
    const light = createTheme({
      colors: { dangerText: '#aa0055', warningText: '#7a4b00' },
    });
    const dark = colors(convertToDarkTheme(light));

    expect(colors(light).dangerText).toBe('#aa0055');
    expect(colors(light).warningText).toBe('#7a4b00');
    expect(dark.dangerText).not.toBe(dark.danger);
    expect(dark.warningText).not.toBe('#7a4b00');
  });
});

test('a zero radius or spacing gets a unit, so the tokens work in calc() and max()', () => {
  const theme = createTheme({
    id: 'zero',
    borderRadius: { s: '0', m: 0 },
    spacing: { s: '0', m: '12px' },
    borders: { width: '0' },
    focusRing: { width: '0' },
    colors: {
      formsBorderWidth: '0',
      formsBorderRadius: '0',
      formsPadding: '8px',
      formsError: '#000',
    },
  });

  expect(theme.tokens.borderRadius.s).toBe('0px');
  expect(theme.tokens.borderRadius.m).toBe('0px');
  expect(theme.tokens.spacing.s).toBe('0px');
  expect(theme.tokens.spacing.m).toBe('12px');
  expect(theme.tokens.borders.width).toBe('0px');
  expect(theme.tokens.focusRing.width).toBe('0px');
  expect(theme.tokens.colors.formsBorderWidth).toBe('0px');
  expect(theme.tokens.colors.formsBorderRadius).toBe('0px');
  expect(theme.tokens.colors.formsPadding).toBe('8px');
  expect(theme.tokens.colors.formsError).toBe('#000');
});

test('the theme type says 0px for a zero length', () => {
  const theme = createTheme({
    spacing: { s: 0, m: '12px' },
    borderRadius: { s: '0' },
    borders: { width: '0', style: 'dashed' },
    focusRing: { width: '0' },
    colors: { formsBorderWidth: '0', formsPadding: '0', primary: '#000' },
    segmentedControl: {
      inset: '0',
      radius: '15px',
      height: { s: '0', m: '44px' },
      paddingInline: '0',
    },
  } as const);
  const segmented = theme.tokens.segmentedControl!;

  expectTypeOf(segmented.inset).toEqualTypeOf<'0px'>();
  expectTypeOf(segmented.radius).toEqualTypeOf<'15px'>();
  expectTypeOf(segmented.height.s).toEqualTypeOf<'0px'>();
  expectTypeOf(segmented.height.m).toEqualTypeOf<'44px'>();
  // Not computed with, so it stays as it is.
  expectTypeOf(segmented.paddingInline).toEqualTypeOf<'0'>();

  expect(segmented).toEqual({
    inset: '0px',
    radius: '15px',
    height: { s: '0px', m: '44px' },
    paddingInline: '0',
  });

  expectTypeOf(theme.tokens.spacing.s).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.spacing.m).toEqualTypeOf<'12px'>();
  expectTypeOf(theme.tokens.borderRadius.s).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.borders.width).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.borders.style).toEqualTypeOf<'dashed'>();
  expectTypeOf(theme.tokens.focusRing.width).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.colors.formsBorderWidth).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.colors.formsPadding).toEqualTypeOf<'0px'>();
  expectTypeOf(theme.tokens.colors.primary).toEqualTypeOf<'#000'>();

  expect(theme.tokens.focusRing.width).toBe('0px');
});

test('the theme type says a number token can be 0px', () => {
  const amount: number = 0;
  const theme = createTheme({ spacing: { gap: amount, row: 4 } });

  expectTypeOf(theme.tokens.spacing.gap).toEqualTypeOf<number | '0px'>();

  expect(theme.tokens.spacing.gap).toBe('0px');
});

/** The lowest contrast of `text` on the surface and on an Alert tint */
function alertContrast(text: string, status: string, surface: string) {
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  const luminance = (channels: number[]) =>
    channels.reduce((sum, channel, i) => {
      const v = channel / 255;
      const linear = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][i];
    }, 0);

  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const background = rgb(surface);
  const tint = rgb(status).map((c, i) => c * 0.25 + background[i] * 0.75);
  return Math.min(ratio(rgb(text), background), ratio(rgb(text), tint));
}

// Text the theme makes itself must be readable on what it sits on, for any
// surface and primary color an app picks, in light and in auto dark mode.
describe('derived text colors are readable', () => {
  const surfaces = [
    '#ffffff',
    '#f5f5f4',
    '#f1f5f9',
    '#e0e5ec',
    '#fef3c7',
    '#0f172a',
    '#111827',
    '#334155',
    '#3f3f46',
    '#4b5563',
  ];
  const primaries = [
    '#f97316',
    '#10b981',
    '#0ea5e9',
    '#fbbf24',
    '#2563eb',
    '#4f46e5',
    '#e2e8f0',
  ];
  const seenOn = (fg: string, bg: string) => {
    const [r, g, b, a] = hexToRGBA(fg);
    const [br, bg2, bb] = hexToRGBA(bg);
    return RGBAToHex(
      `rgba(${r * a + br * (1 - a)}, ${g * a + bg2 * (1 - a)}, ${b * a + bb * (1 - a)}, 1)`,
    );
  };

  const failures = (theme: Theme) => {
    const c = theme.tokens.colors;
    const pairs: [string, string, string][] = [
      ['linkText', c.linkText, c.surface],
      ['gray-50', c.gray[50], c.surface],
      ['placeholder', c.formsTextPlaceholder, c.formsBackground],
      ['placeholder on hover', c.formsTextPlaceholder, c.formsBackgroundHover],
      ['placeholder on focus', c.formsTextPlaceholder, c.formsBackgroundFocus],
      ['tooltipText', c.tooltipText, c.tooltipBackground],
    ];
    return pairs
      .filter(([, fg, bg]) => contrast(seenOn(fg, bg), bg) < 4.5)
      .map(([name, fg, bg]) => `${name} ${fg} on ${bg}`);
  };

  test.each(surfaces)('on the surface %s', (surface) => {
    const found: string[] = [];

    for (const primary of primaries) {
      const theme = createTheme({ colors: { surface, primary } });
      found.push(...failures(theme).map((f) => `${primary}: ${f}`));
      if (!isDarkTheme(theme)) {
        const dark = convertToDarkTheme(theme);
        found.push(...failures(dark).map((f) => `${primary} dark: ${f}`));
      }
    }

    expect(found).toEqual([]);
  });

  test('keeps a bright tooltip readable in auto dark mode', () => {
    const theme = createTheme({
      colors: { tooltipBackground: '#ffcc00', tooltipText: '#111111' },
    });
    const dark = convertToDarkTheme(theme);

    expect(failures(dark)).toEqual([]);
    // A tooltip that is readable keeps its colors.
    expect(theme.tokens.colors.tooltipText).toBe('#111111');
  });

  test('blends translucent colors over the surface for focusRing and onPrimary', () => {
    const theme = createTheme({
      colors: {
        surface: '#ffffff',
        primary: 'rgba(15, 23, 42, 0.2)',
      },
    });

    // rgba(15, 23, 42, 0.2) on #ffffff looks light (~#cfd1d6), so text on it
    // must be dark and the focus ring must be darkened to at least 3:1.
    expect(theme.tokens.colors.onPrimary).toBe('#111827');
    expect(theme.tokens.focusRing.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(
      contrast(theme.tokens.focusRing.color, theme.tokens.colors.surface),
    ).toBeGreaterThanOrEqual(3);
  });

  test('resets theme-body-background in getThemeVariables so nested scopes do not inherit outer gradients', () => {
    const plain = createTheme({ id: 'plain' });
    const withBg = createTheme({
      id: 'with-bg',
      theme: { bodyBackground: 'linear-gradient(#eee, #ccc)' },
    });

    expect(getThemeVariables(plain)['theme-body-background']).toBe('initial');
    expect(getThemeVariables(withBg)['theme-body-background']).toBe(
      'linear-gradient(#eee, #ccc)',
    );
  });

  test('keeps translucent headers and tooltips readable in automatic dark mode', () => {
    const light = createTheme({
      colors: {
        surface: '#ffffff',
        base: 'rgba(15, 23, 42, 0.2)',
        tooltipBackground: 'rgba(15, 23, 42, 0.2)',
        tooltipText: '#111827',
      },
    });

    expect(light.tokens.colors.baseText).toBe('#1f2937');
    expect(
      contrast(
        light.tokens.colors.baseText,
        seenOn(
          RGBAToHex(light.tokens.colors.base),
          light.tokens.colors.surface,
        ),
      ),
    ).toBeGreaterThanOrEqual(4.5);

    const dark = convertToDarkTheme(light);

    expect(dark.tokens.colors.baseText).toBe('#f9fafb');
    expect(dark.tokens.colors.tooltipText).toBe('#f9fafb');
    expect(
      contrast(
        dark.tokens.colors.baseText,
        seenOn(RGBAToHex(dark.tokens.colors.base), dark.tokens.colors.surface),
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        dark.tokens.colors.tooltipText,
        seenOn(
          RGBAToHex(dark.tokens.colors.tooltipBackground),
          dark.tokens.colors.surface,
        ),
      ),
    ).toBeGreaterThanOrEqual(4.5);

    // Translucent tooltip/header text is blended over the background before
    // checking contrast, so low-contrast alpha text is recomputed.
    const translucentText = createTheme({
      colors: {
        tooltipBackground: '#8c8c8c',
        tooltipText: 'rgba(0, 0, 0, 0.8)',
        base: '#8c8c8c',
        baseText: 'rgba(0, 0, 0, 0.8)',
      },
    });
    const darkTranslucentText = convertToDarkTheme(translucentText);

    expect(
      contrast(
        seenOn(
          RGBAToHex(darkTranslucentText.tokens.colors.tooltipText),
          darkTranslucentText.tokens.colors.tooltipBackground,
        ),
        darkTranslucentText.tokens.colors.tooltipBackground,
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        seenOn(
          RGBAToHex(darkTranslucentText.tokens.colors.baseText),
          darkTranslucentText.tokens.colors.base,
        ),
        darkTranslucentText.tokens.colors.base,
      ),
    ).toBeGreaterThanOrEqual(4.5);

    // Opaque dark headers and tooltips keep their original colors.
    const opaqueDarkHeader = createTheme({
      colors: {
        base: '#1e293b',
        baseText: '#e2e8f0',
        tooltipBackground: '#0f172a',
        tooltipText: '#f8fafc',
      },
    });
    const converted = convertToDarkTheme(opaqueDarkHeader);

    expect(converted.tokens.colors.base).toBe('#1e293b');
    expect(converted.tokens.colors.baseText).toBe('#e2e8f0');
    expect(converted.tokens.colors.tooltipBackground).toBe('#0f172a');
    expect(converted.tokens.colors.tooltipText).toBe('#f8fafc');
  });

  test('convertToDarkTheme normalizes absent or partial colors.selection for ThemeProvider and ThemeScope', () => {
    const light = createTheme({ colors: { primary: '#ffff00' } });
    const { selection: _, ...colorsWithoutSelection } = light.tokens.colors;
    const withoutSelection = {
      ...light,
      tokens: { ...light.tokens, colors: colorsWithoutSelection },
    };
    const darkWithout = convertToDarkTheme(withoutSelection);

    expect(darkWithout.tokens.colors.selection.background).toBe(
      darkWithout.tokens.colors.primary,
    );
    expect(
      contrast(
        darkWithout.tokens.colors.selection.text,
        darkWithout.tokens.colors.selection.background,
      ),
    ).toBeGreaterThanOrEqual(4.5);

    const partialSelection = {
      ...light,
      tokens: {
        ...light.tokens,
        colors: {
          ...colorsWithoutSelection,
          selection: { text: '#000' },
        },
      },
    };
    const darkPartial = convertToDarkTheme(partialSelection);

    expect(darkPartial.tokens.colors.selection.background).toBe(
      darkPartial.tokens.colors.primary,
    );
    expect(
      contrast(
        darkPartial.tokens.colors.selection.text,
        darkPartial.tokens.colors.selection.background,
      ),
    ).toBeGreaterThanOrEqual(4.5);

    // Converted older themes pass directly into public components without casts.
    render(
      <ThemeProvider theme={darkWithout}>
        <ThemeScope theme={darkPartial}>Scoped</ThemeScope>
      </ThemeProvider>,
    );

    expect(screen.getByText('Scoped')).toBeInTheDocument();
  });
});

describe('segmentedControl tokens', () => {
  // SegmentedControl does math with these, and `calc(0 - 3px)` is invalid.
  test('a zero in the tokens it computes with gets a unit', () => {
    const tokens = createTheme({
      segmentedControl: {
        inset: '0',
        radius: '0',
        height: { s: '0', m: '44px' },
        paddingInline: '0',
      },
    }).tokens.segmentedControl;

    expect(tokens).toEqual({
      inset: '0px',
      radius: '0px',
      height: { s: '0px', m: '44px' },
      // Not computed with, so it stays as it is.
      paddingInline: '0',
    });
  });

  test('a count font size in % becomes em, as the padding math counts % from the width', () => {
    const count = (fontSize: string) =>
      createTheme({ segmentedControl: { count: { fontSize, padding: '0' } } })
        .tokens.segmentedControl?.count;

    expect(count('75%')).toEqual({ fontSize: '0.75em', padding: '0' });
    expect(count(' 120.5% ')).toEqual({ fontSize: '1.205em', padding: '0' });
    expect(count('12px')).toEqual({ fontSize: '12px', padding: '0' });
    expect(count('calc(50% + 2px)')?.fontSize).toBe('calc(50% + 2px)');
  });

  test('automatic dark mode converts color names like the same hex colors', () => {
    const dark = (color: string) =>
      convertToDarkTheme(
        createTheme({
          segmentedControl: {
            background: color,
            text: color,
            flex: 'auto',
            checked: { background: color, text: color },
            count: { background: color, text: color },
          },
        }),
      ).tokens.segmentedControl as SegmentedControlTokens;

    const named = dark('white');

    expect(named).toEqual(dark('#ffffff'));
    expect(named.checked?.background).not.toBe('white');
    // Words that are no colors stay.
    expect(named.flex).toBe('auto');
  });
});

test.each([
  ['#0f172a', 'rgba(255,255,255,0.08)', '#222a3b'],
  ['#f1f5f9', 'transparent', '#f1f5f9'],
])(
  'createTheme measures placeholder contrast on fields over %s',
  (surface, field, visible) => {
    const { colors } = createTheme({
      colors: {
        surface,
        formsBackground: field,
        formsBackgroundHover: field,
        formsBackgroundFocus: field,
      },
    }).tokens;

    expect(
      contrast(colors.formsTextPlaceholder, visible),
    ).toBeGreaterThanOrEqual(4.5);
  },
);

test('convertToDarkTheme blends translucent gray steps over surface before keeping contrast monotonic', () => {
  const light = createTheme({
    colors: {
      surface: '#ffffff',
      gray: {
        50: 'rgba(0, 0, 0, 0.6)',
        60: '#475569',
        70: '#334155',
        80: '#1e293b',
        90: '#0f172a',
        95: '#020617',
      },
    },
  });
  const dark = convertToDarkTheme(light);

  // Translucent gray-50 (~60% alpha) has ~5.7:1 visible contrast, not 21:1,
  // so darker/lighter steps after it keep their distinct hierarchy instead of
  // collapsing to pure black or pure white.
  expect(dark.tokens.colors.gray[60]).not.toBe('#ffffff');
  expect(dark.tokens.colors.gray[70]).not.toBe('#ffffff');
  expect(dark.tokens.colors.gray[60]).not.toBe(dark.tokens.colors.gray[95]);
});
