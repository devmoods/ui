import React, {
  createContext,
  useContext,
  useLayoutEffect,
  ReactNode,
  useState,
  useMemo
} from 'react';
import { CSSPropertyAccessorProxy, flatten, cssProxy } from './utils';
import { useMediaQueries } from './useMediaQueries';

type ThemedComponent<T = { [key: string]: any }> = T & {
  [key: string]: any;
};

const createMediaQuery = (n: string) => `screen and (min-width: ${n})`;

export function createTheme(colors: { primary?: string; secondary?: string }) {
  const { primary = '#0074d9', secondary = '#a2c14e', ...restColors } = colors;
  const danger = '#d2322d';
  return {
    tokens: {
      spacing: {
        none: '0px',
        xxs: '2px',
        xs: '4px',
        s: '8px',
        m: '16px',
        l: '24px',
        xl: '32px',
        xxl: '64px'
      },
      colors: {
        primary,
        secondary,
        primaryLight: adjustColor(primary, 20),
        primaryDark: adjustColor(primary, -20),
        secondaryLight: adjustColor(secondary, 20),
        secondaryDark: adjustColor(secondary, -20),
        danger,
        dangerLight: adjustColor(danger, 20),
        dangerDark: adjustColor(danger, -20),
        focusRing: 'rgba(64, 122, 230, 0.6)',
        ...restColors
      }
    },
    breakpoints: [
      createMediaQuery('0px'),
      createMediaQuery('576px'),
      createMediaQuery('1200px')
    ]
  };
}

const defaultTheme = createTheme({
  primary: '#0074d9',
  secondary: '#a2c14e'
});

export type Theme = typeof defaultTheme;

export type Spacing = keyof Theme['tokens']['spacing'];
export type Colors = keyof Theme['tokens']['colors'];

const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
  tokens: CSSPropertyAccessorProxy<Theme['tokens']>;
  breakpoints: boolean[];
}>({
  theme: defaultTheme,
  setTheme: () => {},
  tokens: cssProxy(defaultTheme.tokens),
  breakpoints: [false, false, true]
});

export interface ThemeProviderProps {
  theme?: Theme;
  children: ReactNode;
  injectCssCustomProperties?: boolean;
}

export function ThemeProvider({
  theme = defaultTheme,
  children,
  injectCssCustomProperties = true
}: ThemeProviderProps) {
  const [currentTheme, setCurrentTheme] = useState(theme);

  useLayoutEffect(() => {
    if (injectCssCustomProperties) {
      updateCssVariables(flatten(currentTheme.tokens as any));
    }
  }, [currentTheme, injectCssCustomProperties]);

  const breakpoints = useMediaQueries(theme.breakpoints);

  const value = useMemo(
    () => ({
      theme: currentTheme,
      tokens: cssProxy(currentTheme.tokens),
      setTheme: setCurrentTheme,
      breakpoints
    }),
    [currentTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useBreakpoints() {
  const { breakpoints } = useTheme();
  return breakpoints;
}

export function useTokens() {
  const { tokens } = useTheme();
  return tokens;
}

function updateCssVariables(variables: { [key: string]: any }) {
  for (const value in variables) {
    document.documentElement.style.setProperty(`--${value}`, variables[value]);
  }
}

export function adjustColor(color: string, amount: number) {
  const adjusted = color
    .replace(/^#/, '')
    .replace(/../g, color =>
      (
        '0' +
        Math.min(255, Math.max(0, parseInt(color, 16) + amount)).toString(16)
      ).substr(-2)
    );

  return `#${adjusted}`;
}
