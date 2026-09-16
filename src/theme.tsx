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

type ThemeTokenPrimitive = string | number | boolean;

interface ThemeScale {
  [key: string]: string | number;
}

export interface ThemeTokenGroup {
  [key: string]: ThemeTokenPrimitive | ThemeTokenGroup | undefined;
}

export interface ThemeColorScale {
  '05'?: string;
  10?: string;
  20?: string;
  30?: string;
  40?: string;
  50?: string;
  60?: string;
  70?: string;
  80?: string;
  90?: string;
  95?: string;
  [key: string]: string | undefined;
}

export interface ThemeColorsDefinition {
  primary?: string;
  secondary?: string;
  danger?: string;
  base?: string;
  gray?: ThemeColorScale;
  red?: ThemeColorScale;
  selection?: {
    background?: string;
    text?: string;
  };
  [key: string]: string | ThemeColorScale | ThemeTokenGroup | undefined;
}

export interface ThemeDefinition {
  id?: string;
  colors?: ThemeColorsDefinition;
  spacing?: ThemeScale;
  fonts?: { [key: string]: string };
  borderRadius?: ThemeScale;
  shadows?: ThemeScale;
  focusRing?: {
    color?: string;
    width?: string;
  };
  cursor?: {
    pointer?: string;
  };
  zIndex?: number[];
  breakpoints?: string[];
  [key: string]: unknown;
}

type ThemeOptionKey =
  | 'id'
  | 'colors'
  | 'spacing'
  | 'fonts'
  | 'borderRadius'
  | 'shadows'
  | 'focusRing'
  | 'cursor'
  | 'zIndex'
  | 'breakpoints';

type DefinitionValue<
  Definition,
  Key extends PropertyKey,
> = Key extends keyof Definition ? NonNullable<Definition[Key]> : {};

export type FullThemeDefinition<
  Definition extends ThemeDefinition = ThemeDefinition,
> = ReturnType<typeof _createTheme<Definition>>;

const defaultBreakpoints = [
  createMediaQuery('0px'),
  createMediaQuery('600px'),
  createMediaQuery('1200px'),
];

function invertColor(hex: string) {
  const [h, s, l, a] = hexToHSLA(hex);
  return `hsla(${h}, ${s * 0.9}%, ${100 - l}%, ${a})`;
}

/**
 * Takes a light theme and automatically darkens it.
 */
export function convertToDarkTheme<Definition extends ThemeDefinition>(
  theme: FullThemeDefinition<Definition>,
): FullThemeDefinition<Definition> {
  return JSON.parse(JSON.stringify(theme), (key, value) => {
    if (typeof value === 'string' && parseHexColor(value) != null) {
      return invertColor(value);
    }

    return value;
  });
}

export function createTheme<Definition extends ThemeDefinition>(
  theme: Definition,
): FullThemeDefinition<Definition> {
  return _createTheme(theme);
}

function _createTheme<Definition extends ThemeDefinition>(theme: Definition) {
  const {
    id = `theme-${new Date().getTime() * Math.random()}`,
    breakpoints = defaultBreakpoints,
    zIndex,
    colors = {},
    spacing,
    fonts,
    borderRadius,
    shadows,
    focusRing,
    cursor,
    ...customTokens
  } = theme;

  const {
    primary = '#0074d9',
    secondary = '#a2c14e',
    danger = '#d2322d',
    base = '#ffffff',
    gray: grayOverrides,
    red: redOverrides,
    selection: selectionOverrides,
    ...restColorsWithBase
  } = colors;

  const restColors = restColorsWithBase;

  const white = '#fff';
  const black = '#000';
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
    ...grayOverrides,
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
    ...redOverrides,
  };

  const result = {
    id,
    tokens: {
      ...customTokens,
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
        ...spacing,
      },
      fonts: {
        base: 'Inter',
        ...fonts,
      },
      colors: {
        base,
        gray,
        red,
        linkText: primary,
        primaryText: '#1f2937',
        baseText: base === '#ffffff' ? gray[70] : adjustColor(base, 100),
        primary,
        secondary,
        primaryLight: adjustColor(primary, 20),
        primaryDark: adjustColor(primary, -20),
        secondaryLight: adjustColor(secondary, 20),
        secondaryDark: adjustColor(secondary, -20),
        danger,
        dangerLight: adjustColor(danger, 20),
        dangerDark: adjustColor(danger, -20),
        warning: '#fbbf24',
        warningTint: adjustColor('#fff3cd', -10),
        warningLight: '#fff3cd',
        success: '#047857',
        successTint: adjustColor('#d4edda', -10),
        successLight: '#d4edda',
        info: '#0c5460',
        infoTint: adjustColor('#d1ecf1', -10),
        infoLight: '#d1ecf1',
        white,
        black,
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
          ...selectionOverrides,
        },
        ...restColors,
      },
      shadows: {
        elevation0: 'none',
        elevation1:
          '0 1px 2px rgba(0, 0, 0, 0.1), 0 1px 4px rgba(0, 0, 0, 0.1)',
        elevation2:
          '0px 3px 1px -2px rgba(0,0,0,0.2),0px 2px 2px 0px rgba(0,0,0,0.14),0px 1px 5px 0px rgba(0,0,0,0.12)',
        ...shadows,
      },
      borderRadius: {
        s: '4px',
        m: '6px',
        ...borderRadius,
      },
      focusRing: {
        width: '2px',
        color: 'rgba(64, 122, 230, 0.6)',
        ...focusRing,
      },
      zIndex: zIndex ?? Array.from({ length: 10 }).map((_, i) => i * 100),
      cursor: {
        pointer: 'pointer',
        ...cursor,
      },
    },
    breakpoints,
  };

  return result as typeof result & {
    tokens: typeof result.tokens &
      Omit<Definition, ThemeOptionKey> & {
        colors: typeof result.tokens.colors &
          DefinitionValue<Definition, 'colors'>;
        spacing: typeof result.tokens.spacing &
          DefinitionValue<Definition, 'spacing'>;
        fonts: typeof result.tokens.fonts &
          DefinitionValue<Definition, 'fonts'>;
        borderRadius: typeof result.tokens.borderRadius &
          DefinitionValue<Definition, 'borderRadius'>;
        shadows: typeof result.tokens.shadows &
          DefinitionValue<Definition, 'shadows'>;
        focusRing: typeof result.tokens.focusRing &
          DefinitionValue<Definition, 'focusRing'>;
        cursor: typeof result.tokens.cursor &
          DefinitionValue<Definition, 'cursor'>;
      };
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

export interface ThemeContextValue<ThemeType extends Theme = Theme> {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  darkMode: boolean;
  setDarkMode: Dispatch<SetStateAction<boolean>>;
  tokens: CSSPropertyAccessorProxy<ThemeType['tokens']>;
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
  const [darkModePreference, setDarkMode] = useStorageState(
    'dmk-dark-mode',
    respectDefaultDarkMode ? defaultDarkMode : false,
  );
  const darkMode = allowDarkMode && darkModePreference;
  const currentTheme = darkMode ? darkThemeDefinition : currentThemeDefinition;

  const themeColor = currentTheme.tokens.colors.base;

  useEffect(() => {
    const div = document.createElement('div');
    div.style.background = themeColor;
    document.body.appendChild(div);
    const color = window.getComputedStyle(div).backgroundColor;
    document.body.removeChild(div);

    const previousThemeColor =
      document.documentElement.style.getPropertyValue('--theme-color');
    const previousThemeColorPriority =
      document.documentElement.style.getPropertyPriority('--theme-color');
    document.documentElement.style.setProperty('--theme-color', themeColor);

    let el = document.querySelector('meta[name="theme-color"]');
    const createdMetaElement = el == null;
    if (el == null) {
      el = document.createElement('meta');
      el.setAttribute('name', 'theme-color');
      document.head.appendChild(el);
    }
    const previousMetaContent = el.getAttribute('content');
    el.setAttribute('content', RGBAToHex(color));

    return () => {
      restoreStyleProperty(
        document.documentElement,
        '--theme-color',
        previousThemeColor,
        previousThemeColorPriority,
      );

      if (createdMetaElement) {
        el.remove();
      } else if (previousMetaContent == null) {
        el.removeAttribute('content');
      } else {
        el.setAttribute('content', previousMetaContent);
      }
    };
  }, [darkMode, themeColor]);

  useInsertionEffect(() => {
    const mode = darkMode ? 'dark' : 'light';
    const previousMode = document.body.getAttribute('data-mode');
    const previousColorScheme =
      document.documentElement.style.getPropertyValue('color-scheme');
    const previousColorSchemePriority =
      document.documentElement.style.getPropertyPriority('color-scheme');
    let restoreCssVariables = () => {};

    if (injectCssCustomProperties) {
      restoreCssVariables = updateCssVariables(
        flatten(currentTheme.tokens as any),
      );
    }
    document.body.setAttribute('data-mode', mode);
    document.documentElement.style.setProperty('color-scheme', mode);

    return () => {
      restoreCssVariables();
      restoreStyleProperty(
        document.documentElement,
        'color-scheme',
        previousColorScheme,
        previousColorSchemePriority,
      );
      if (previousMode == null) {
        document.body.removeAttribute('data-mode');
      } else {
        document.body.setAttribute('data-mode', previousMode);
      }
    };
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

export function useTheme<ThemeType extends Theme = Theme>() {
  return use(ThemeContext) as unknown as ThemeContextValue<ThemeType>;
}

export function useBreakpoints() {
  return use(BreakpointsContext);
}

export function useTokens<ThemeType extends Theme = Theme>() {
  const { tokens } = useTheme<ThemeType>();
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
  const previousValues = Object.keys(variables).map((key) => {
    const property = `--${key}`;
    const value = document.documentElement.style.getPropertyValue(property);
    const priority =
      document.documentElement.style.getPropertyPriority(property);
    document.documentElement.style.setProperty(property, variables[key]);
    return { property, value, priority };
  });

  return () => {
    for (const { property, value, priority } of previousValues) {
      restoreStyleProperty(document.documentElement, property, value, priority);
    }
  };
}

function restoreStyleProperty(
  element: HTMLElement,
  property: string,
  value: string,
  priority: string,
) {
  if (value === '') {
    element.style.removeProperty(property);
  } else {
    element.style.setProperty(property, value, priority);
  }
}

export function adjustColor(color: string, amount: number) {
  const rgba = parseHexColor(color);
  if (rgba == null) {
    if (amount === 0) {
      return color;
    }

    const target = amount > 0 ? 'white' : 'black';
    const percentage = Math.min(100, (Math.abs(amount) / 255) * 100);
    return `color-mix(in srgb, ${color}, ${target} ${+percentage.toFixed(2)}%)`;
  }

  const [r, g, b, a] = rgba;
  const adjustChannel = (channel: number) =>
    Math.round(Math.min(255, Math.max(0, channel + amount)));
  const channels = [adjustChannel(r), adjustChannel(g), adjustChannel(b)];
  const alpha = a === 1 ? [] : [Math.round(a * 255)];
  return `#${[...channels, ...alpha]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function hexToRGBA(hex: string) {
  const color = parseHexColor(hex);
  if (color == null) {
    throw new Error(`Invalid hex: ${hex.replace(/^#/, '')}`);
  }

  return color;
}

function parseHexColor(hex: string) {
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }

  if (!/^(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) {
    return null;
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
