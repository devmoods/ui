import {
  type Dispatch,
  type SetStateAction,
  createContext,
  type ReactNode,
  useState,
  useMemo,
  useEffect,
  useInsertionEffect,
  use,
} from 'react';

import { useMedia } from './useMedia';
import { useStorageState } from './useStorageState';
import {
  type CSSPropertyAccessorProxy,
  createNamedContext,
  cssProxy,
  flatten,
} from './utils';

const createMediaQuery = (n: string) => `screen and (min-width: ${n})`;

interface BaseThemeDefinition {
  id?: string;
  colors?: {
    primary?: string;
    secondary?: string;
    danger?: string;
    [key: string]: string | undefined;
  };
  spacing?: { [key: string]: string };
  borderRadius?: { [key: string]: any };
  shadows?: { [key: string]: any };
  focusRing?: {
    color?: string;
    width?: string;
  };
  cursor?: {
    pointer?: string;
  };
  [key: string]: any;
}

export interface FullThemeDefinition extends ReturnType<typeof _createTheme> {}

const defaultBreakpoints = [
  createMediaQuery('0px'),
  createMediaQuery('600px'),
  createMediaQuery('1200px'),
];

/**
 * Inverts a color's lightness while preserving hue and saturation.
 * Applies slight desaturation to avoid overly vibrant colors in dark mode.
 */
function invertColor(hex: string) {
  const [h, s, l, a] = hexToHSLA(hex);
  // Invert lightness and slightly reduce saturation for dark mode
  const newL = 100 - l;
  const newS = s * 0.9;
  return HSLAToHex(h, newS, newL, a);
}

/**
 * Adjusts a color for dark mode without fully inverting it.
 * This is better for semantic colors that should remain recognizable.
 */
function adjustForDarkMode(hex: string) {
  const [h, s, l, a] = hexToHSLA(hex);
  // For mid-tone colors, adjust lightness to work on dark backgrounds
  // Lighter colors get darker, darker colors get lighter
  let newL: number;
  if (l > 50) {
    // Light colors: reduce lightness to work on dark backgrounds
    newL = Math.max(20, l - 30);
  } else {
    // Dark colors: increase lightness to be visible on dark backgrounds
    newL = Math.min(80, l + 30);
  }
  // Slightly boost saturation for dark mode to maintain vibrancy
  const newS = Math.min(100, s * 1.05);
  return HSLAToHex(h, newS, newL, a);
}

// Keys that represent semantic colors that should remain recognizable in dark mode
const semanticColorKeys = new Set([
  'danger',
  'warning',
  'success',
  'info',
  'primary',
  'secondary',
]);

/**
 * Takes a light theme and automatically converts it to a dark theme.
 * Semantic colors are adjusted rather than inverted to remain recognizable.
 * Background colors and grays are fully inverted.
 */
export function convertToDarkTheme(
  theme: FullThemeDefinition,
): FullThemeDefinition {
  return JSON.parse(JSON.stringify(theme), (key, value) => {
    if (typeof value === 'string' && value.startsWith('#')) {
      // Check if this is a semantic color key
      const baseKey = key
        .replace(/Light$|Dark$|Lighter$|Darker$|Tint$/, '')
        .toLowerCase();
      if (semanticColorKeys.has(baseKey)) {
        return adjustForDarkMode(value);
      }
      // Regular colors get inverted
      return invertColor(value);
    }

    return value;
  });
}

export function createTheme(theme: BaseThemeDefinition): FullThemeDefinition {
  return _createTheme(theme);
}

function _createTheme(theme: BaseThemeDefinition) {
  const { id = `theme-${new Date().getTime() * Math.random()}`, ...tokens } =
    theme;

  const {
    primary = '#0074d9',
    secondary = '#a2c14e',
    danger = '#d2322d',
    ...restColorsWithBase
  } = tokens.colors || {};

  const { base = '#ffffff', ...restColors } = restColorsWithBase;

  const white = '#fff';
  const gray = {
    '05': '#f9fafb',
    10: '#f3f4f6',
    20: '#e5e7eb',
    30: '#d1d5db',
    40: '#9ca3af',
    50: '#6b7280',
    60: '#4b5563',
    70: '#374151',
    80: '#1f2937',
    90: '#111827',
    95: '#030712',
  };

  const red = {
    '05': '#fef2f2',
    10: '#fee2e2',
    20: '#fecaca',
    30: '#fca5a5',
    40: '#f87171',
    50: '#ef4444',
    60: '#dc2626',
    70: '#b91c1c',
    80: '#991b1b',
    90: '#7f1d1d',
    95: '#450a0a',
  };

  // Green scale - for success states
  const green = {
    '05': '#f0fdf4',
    10: '#dcfce7',
    20: '#bbf7d0',
    30: '#86efac',
    40: '#4ade80',
    50: '#22c55e',
    60: '#16a34a',
    70: '#15803d',
    80: '#166534',
    90: '#14532d',
    95: '#052e16',
  };

  // Blue scale - for info states
  const blue = {
    '05': '#eff6ff',
    10: '#dbeafe',
    20: '#bfdbfe',
    30: '#93c5fd',
    40: '#60a5fa',
    50: '#3b82f6',
    60: '#2563eb',
    70: '#1d4ed8',
    80: '#1e40af',
    90: '#1e3a8a',
    95: '#172554',
  };

  // Amber/Yellow scale - for warning states
  const amber = {
    '05': '#fffbeb',
    10: '#fef3c7',
    20: '#fde68a',
    30: '#fcd34d',
    40: '#fbbf24',
    50: '#f59e0b',
    60: '#d97706',
    70: '#b45309',
    80: '#92400e',
    90: '#78350f',
    95: '#451a03',
  };

  // Cyan scale - alternative info color
  const cyan = {
    '05': '#ecfeff',
    10: '#cffafe',
    20: '#a5f3fc',
    30: '#67e8f9',
    40: '#22d3ee',
    50: '#06b6d4',
    60: '#0891b2',
    70: '#0e7490',
    80: '#155e75',
    90: '#164e63',
    95: '#083344',
  };

  return {
    id,
    tokens: {
      ...tokens,
      spacing: {
        auto: 'auto',
        none: '0px',
        xxs: '2px',
        xs: '4px',
        s: '8px',
        m: '16px',
        l: '24px',
        xl: '32px',
        xxl: '64px',
        ...tokens.spacing,
      },
      fonts: {
        base: 'Inter',
        ...tokens.fonts,
      },
      colors: {
        base,
        gray,
        red,
        green,
        blue,
        amber,
        cyan,
        linkText: primary,
        primaryText: '#1f2937',
        baseText: base === '#ffffff' ? gray[70] : adjustColor(base, 100),
        primary,
        secondary,
        primaryLight: lightenColor(primary, 15),
        primaryDark: darkenColor(primary, 15),
        primaryLighter: lightenColor(primary, 30),
        primaryDarker: darkenColor(primary, 30),
        secondaryLight: lightenColor(secondary, 15),
        secondaryDark: darkenColor(secondary, 15),
        danger,
        dangerLight: lightenColor(danger, 15),
        dangerDark: darkenColor(danger, 15),
        dangerLighter: red['20'],
        dangerDarker: red['80'],
        // Warning colors - using amber scale for better visibility
        warning: amber['50'],
        warningLight: amber['10'],
        warningTint: amber['20'],
        warningDark: amber['70'],
        // Success colors - using green scale for better consistency
        success: green['60'],
        successLight: green['10'],
        successTint: green['20'],
        successDark: green['80'],
        // Info colors - using blue scale for better readability and contrast
        info: blue['60'],
        infoLight: blue['10'],
        infoTint: blue['20'],
        infoDark: blue['80'],
        white,
        // Form specific colors
        formsBorder: gray[30],
        formsBorderHover: gray[40],
        formsBorderFocus: 'transparent',
        formsBorderDisabled: '#ccc',
        formsBorderError: red[60],
        formsBorderWidth: '1px',
        formsBorderRadius: '4px',
        formsPadding: '8px',
        formsBackground: gray['05'],
        formsBackgroundHover: white,
        formsBackgroundFocus: white,
        formsBackgroundDisabled: gray[10],
        formsBackgroundError: red['05'],
        formsText: gray[60],
        formsTextDisabled: gray[50],
        formsTextError: gray[60],
        formsTextPlaceholder: gray[40],
        formsError: red[60],
        formsShadow:
          '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.06)',
        selection: {
          background: adjustColor(primary, 10),
          text: '#fff',
        },
        ...restColors,
      },
      shadows: {
        elevation0: 'none',
        elevation1:
          '0 1px 2px rgba(0, 0, 0, 0.1), 0 1px 4px rgba(0, 0, 0, 0.1)',
        elevation2:
          '0px 3px 1px -2px rgba(0,0,0,0.2),0px 2px 2px 0px rgba(0,0,0,0.14),0px 1px 5px 0px rgba(0,0,0,0.12)',
        ...tokens.shadows,
      },
      borderRadius: {
        s: '4px',
        m: '6px',
        ...tokens.borderRadius,
      },
      focusRing: {
        width: '2px',
        color: 'rgba(64, 122, 230, 0.6)',
        ...tokens.focusRing,
      },
      zIndex: Array.from({ length: 10 }).map((_, i) => i * 100),
      cursor: {
        pointer: 'pointer',
        ...tokens.cursor,
      },
    },
    breakpoints: defaultBreakpoints,
  };
}

const defaultTheme = createTheme({
  id: 'dmk-default',
  colors: {
    primary: '#0074d9',
    secondary: '#a2c14e',
  },
});

export type Theme = typeof defaultTheme;

export type Spacing = keyof Theme['tokens']['spacing'];
export type Colors = keyof Theme['tokens']['colors'];

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  darkMode: boolean;
  setDarkMode: Dispatch<SetStateAction<boolean>>;
  tokens: CSSPropertyAccessorProxy<Theme['tokens']>;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: defaultTheme,
  setTheme: () => {},
  darkMode: false,
  setDarkMode: () => false,
  tokens: cssProxy(defaultTheme.tokens),
});

export interface ThemeProviderProps {
  theme?: Theme;
  children: ReactNode;
  injectCssCustomProperties?: boolean;
  /**
   * Whether or not to allow the automatic dark mode
   */
  allowDarkMode?: boolean;
  respectDefaultDarkMode?: boolean;
}

export function ThemeProvider({
  theme = defaultTheme,
  children,
  injectCssCustomProperties = true,
  allowDarkMode = false,
  respectDefaultDarkMode = false,
}: ThemeProviderProps) {
  const [currentThemeDefinition, setCurrentThemeDefinition] = useState(theme);

  useEffect(() => {
    setCurrentThemeDefinition(theme);
  }, [theme]);

  const darkThemeDefinition = useMemo(
    () => convertToDarkTheme(currentThemeDefinition),
    [currentThemeDefinition],
  );

  const defaultDarkMode = useMedia('(prefers-color-scheme: dark)');
  const [darkMode, setDarkMode] = useStorageState(
    'dmk-dark-mode',
    respectDefaultDarkMode ? defaultDarkMode : false,
  );
  const currentTheme =
    darkMode && allowDarkMode ? darkThemeDefinition : currentThemeDefinition;

  const themeColor = currentTheme.tokens.colors.base;

  useEffect(() => {
    const div = document.createElement('div');
    div.style.background = themeColor;
    document.body.appendChild(div);
    const color = window.getComputedStyle(div).backgroundColor;
    document.body.removeChild(div);

    document.documentElement.style.setProperty('--theme-color', themeColor);

    let el = document.querySelector('meta[name="theme-color"]');
    if (el == null) {
      el = document.createElement('meta');
      el.setAttribute('name', 'theme-color');
      document.head.appendChild(el);
    }
    el.setAttribute('content', RGBAToHex(color));
  }, [darkMode, themeColor]);

  useInsertionEffect(() => {
    if (injectCssCustomProperties) {
      updateCssVariables(flatten(currentTheme.tokens as any));
    }
    document.body.setAttribute('data-mode', darkMode ? 'dark' : 'light');
  }, [currentTheme, injectCssCustomProperties, darkMode]);

  const value = useMemo(
    () => ({
      theme: currentTheme,
      tokens: cssProxy(currentTheme.tokens),
      setTheme: setCurrentThemeDefinition,
      darkMode,
      setDarkMode,
    }),
    [currentTheme, darkMode, setDarkMode],
  );

  return (
    <ThemeContext value={value}>
      <BreakpointsProvider breakpoints={theme.breakpoints}>
        {children}
      </BreakpointsProvider>
    </ThemeContext>
  );
}

export function useTheme() {
  return use(ThemeContext);
}

export function useBreakpoints() {
  return use(BreakpointsContext);
}

export function useTokens() {
  const { tokens } = useTheme();
  return tokens;
}

export function useDarkMode() {
  const { darkMode, setDarkMode } = useTheme();
  return [darkMode, setDarkMode] as const;
}

const BreakpointsContext = createNamedContext<boolean[]>('BreakpointsContext', [
  false,
  false,
  true,
]);

function BreakpointsProvider({
  breakpoints,
  children,
}: {
  breakpoints: string[];
  children: ReactNode;
}) {
  const value = useMedia(breakpoints);
  return <BreakpointsContext value={value}>{children}</BreakpointsContext>;
}

function updateCssVariables(variables: { [key: string]: any }) {
  for (const value of Object.keys(variables)) {
    document.documentElement.style.setProperty(`--${value}`, variables[value]);
  }
}

/**
 * Adjusts a hex color's lightness by a given amount using HSL color space.
 * This produces more perceptually uniform results compared to RGB-based adjustments.
 * @param color - The hex color to adjust (e.g., "#0074d9")
 * @param amount - The amount to adjust lightness by (-100 to 100)
 * @returns The adjusted hex color
 */
export function adjustColor(color: string, amount: number) {
  const [h, s, l, a] = hexToHSLA(color);
  // Scale the amount: divide by 2.55 to convert from ~0-255 scale to percentage points
  const scaledAmount = amount / 2.55;
  const newL = Math.max(0, Math.min(100, l + scaledAmount));
  return HSLAToHex(h, s, newL, a);
}

/**
 * Lightens a color by increasing its luminosity.
 * @param color - The hex color to lighten
 * @param percent - Percentage to lighten (0-100)
 */
export function lightenColor(color: string, percent: number) {
  const [h, s, l, a] = hexToHSLA(color);
  const newL = Math.min(100, l + (100 - l) * (percent / 100));
  return HSLAToHex(h, s, newL, a);
}

/**
 * Darkens a color by decreasing its luminosity.
 * @param color - The hex color to darken
 * @param percent - Percentage to darken (0-100)
 */
export function darkenColor(color: string, percent: number) {
  const [h, s, l, a] = hexToHSLA(color);
  const newL = Math.max(0, l - l * (percent / 100));
  return HSLAToHex(h, s, newL, a);
}

/**
 * Adjusts the saturation of a color.
 * @param color - The hex color to adjust
 * @param amount - Positive values increase saturation, negative values decrease
 */
export function saturateColor(color: string, amount: number) {
  const [h, s, l, a] = hexToHSLA(color);
  const newS = Math.max(0, Math.min(100, s + amount));
  return HSLAToHex(h, newS, l, a);
}

/**
 * Creates a tinted version of a color by mixing it with white.
 * @param color - The hex color to tint
 * @param percent - Percentage of white to mix in (0-100)
 */
export function tintColor(color: string, percent: number) {
  const [r, g, b, a] = hexToRGBA(color);
  const factor = percent / 100;
  const newR = Math.round(r + (255 - r) * factor);
  const newG = Math.round(g + (255 - g) * factor);
  const newB = Math.round(b + (255 - b) * factor);
  return RGBToHex(newR, newG, newB, a);
}

/**
 * Creates a shaded version of a color by mixing it with black.
 * @param color - The hex color to shade
 * @param percent - Percentage of black to mix in (0-100)
 */
export function shadeColor(color: string, percent: number) {
  const [r, g, b, a] = hexToRGBA(color);
  const factor = 1 - percent / 100;
  const newR = Math.round(r * factor);
  const newG = Math.round(g * factor);
  const newB = Math.round(b * factor);
  return RGBToHex(newR, newG, newB, a);
}

/**
 * Converts HSLA values to a hex color string.
 */
export function HSLAToHex(h: number, s: number, l: number, a: number = 1) {
  s /= 100;
  l /= 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0,
    g = 0,
    b = 0;

  if (h >= 0 && h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h >= 60 && h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h >= 120 && h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h >= 180 && h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h >= 240 && h < 300) {
    [r, g, b] = [x, 0, c];
  } else if (h >= 300 && h < 360) {
    [r, g, b] = [c, 0, x];
  }

  r = Math.round((r + m) * 255);
  g = Math.round((g + m) * 255);
  b = Math.round((b + m) * 255);

  return RGBToHex(r, g, b, a);
}

/**
 * Converts RGB(A) values to a hex color string.
 */
export function RGBToHex(r: number, g: number, b: number, a: number = 1) {
  const toHex = (n: number) => {
    const hex = Math.round(Math.max(0, Math.min(255, n))).toString(16);
    return hex.length === 1 ? `0${hex}` : hex;
  };

  if (a === 1) {
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  const alpha = Math.round(a * 255);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(alpha)}`;
}

export function hexToRGBA(hex: string) {
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }

  let [r, g, b, a] = [0, 0, 0, 1];
  // #fff
  if (hex.length === 3) {
    r = parseInt(`${hex[0]}${hex[0]}`, 16);
    g = parseInt(`${hex[1]}${hex[1]}`, 16);
    b = parseInt(`${hex[2]}${hex[2]}`, 16);
    a = 1;
  }
  // #ffff
  else if (hex.length === 4) {
    r = parseInt(`${hex[0]}${hex[0]}`, 16);
    g = parseInt(`${hex[1]}${hex[1]}`, 16);
    b = parseInt(`${hex[2]}${hex[2]}`, 16);
    a = parseInt(`${hex[3]}${hex[3]}`, 16);
    a = +(a / 255).toFixed(3);
  }
  // #ffffff
  else if (hex.length === 6) {
    r = parseInt(`${hex[0]}${hex[1]}`, 16);
    g = parseInt(`${hex[2]}${hex[3]}`, 16);
    b = parseInt(`${hex[4]}${hex[5]}`, 16);
    a = 1;
  }
  // #ffffffff
  else if (hex.length === 8) {
    r = parseInt(`${hex[0]}${hex[1]}`, 16);
    g = parseInt(`${hex[2]}${hex[3]}`, 16);
    b = parseInt(`${hex[4]}${hex[5]}`, 16);
    a = parseInt(`${hex[6]}${hex[7]}`, 16);
    a = +(a / 255).toFixed(3);
  }
  // Invalid
  else {
    throw new Error(`Invalid hex: ${hex}`);
  }

  return [r, g, b, a] as const;
}

export function RGBAToHex(rgba: string): string {
  // Extract RGBA values using regex
  const match = rgba.match(
    /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\)/,
  );
  if (!match) {
    return '#ffffff';
  }

  const [, r, g, b, a] = match.map(Number);

  // Convert RGB components to hex
  const toHex = (n: number) => {
    const hex = Math.round(n).toString(16);
    return hex.length === 1 ? `0${hex}` : hex;
  };

  // If alpha is 1 or not specified, return RGB hex
  if (a == null || isNaN(a) || a === 1) {
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  // Include alpha channel if it's not 1
  const alpha = Math.round(a * 255);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(alpha)}`;
}

export function RGBAToHSLA(r: number, g: number, b: number, a: number) {
  // Make r, g, and b fractions of 1
  r /= 255;
  g /= 255;
  b /= 255;

  // Find greatest and smallest channel values
  const cmin = Math.min(r, g, b);
  const cmax = Math.max(r, g, b);
  const delta = cmax - cmin;

  let [h, s, l] = [0, 0, 0];

  if (delta === 0) {
    h = 0;
  }
  // Red is max
  else if (cmax === r) {
    h = ((g - b) / delta) % 6;
  }
  // Green is max
  else if (cmax === g) {
    h = (b - r) / delta + 2;
  }
  // Blue is max
  else {
    h = (r - g) / delta + 4;
  }

  h = Math.round(h * 60);

  // Make negative hues positive behind 360°
  if (h < 0) {
    h += 360;
  }

  // Calculate lightness
  l = (cmax + cmin) / 2;

  // Calculate saturation
  s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  // Multiply l and s by 100
  s = +(s * 100).toFixed(1);
  l = +(l * 100).toFixed(1);

  return [h, s, l, a] as const;
}

export function hexToHSLA(hex: string) {
  return RGBAToHSLA(...hexToRGBA(hex));
}
