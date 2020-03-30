import React, {
  createContext,
  useContext,
  useLayoutEffect,
  ReactNode,
  useState,
  useMemo
} from 'react';

type ThemedComponent<T = { [key: string]: any }> = T & {
  [key: string]: any;
};

export type Theme = {
  backgroundColor?: string;
  textColor?: string;
  primaryColor?: string;
  primaryColorDark?: string;
  primaryColorLight?: string;
  secondaryColor?: string;
  secondaryColorDark?: string;
  secondaryColorLight?: string;
  Button?: ThemedComponent<{
    color?: string;
    hoverColor?: string;
  }>;
  CircularProgress?: ThemedComponent<{
    color?: string;
  }>;
  Checkbox?: ThemedComponent<{
    color?: string;
    checkColor?: string;
  }>;
  Radio?: ThemedComponent;
  [key: string]: ThemedComponent | string | undefined;
};

export function createTheme(theme: Theme): Theme {
  const {
    primaryColor = '#0074d9',
    secondaryColor = '#a2c14e',
    ...rest
  } = theme;
  return {
    primaryColor,
    secondaryColor,
    primaryColorLight: adjustColor(primaryColor, 20),
    primaryColorDark: adjustColor(primaryColor, -20),
    secondaryColorLight: adjustColor(secondaryColor, 20),
    secondaryColorDark: adjustColor(secondaryColor, -20),
    ...rest
  };
}

const defaultTheme = createTheme({
  primaryColor: '#0074d9',
  secondaryColor: '#a2c14e'
});

const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
}>({
  theme: defaultTheme,
  setTheme: () => {}
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({
  theme = defaultTheme,
  children
}: {
  theme?: Theme;
  children: ReactNode;
}) {
  const [currentTheme, setCurrentTheme] = useState(theme);

  useLayoutEffect(() => {
    const flattened = flattenObject(currentTheme);
    updateCssVariables(flattened);
  }, [currentTheme]);

  const value = useMemo(
    () => ({
      theme: currentTheme,
      setTheme: setCurrentTheme
    }),
    [currentTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

function updateCssVariables(variables: { [key: string]: any }) {
  for (const value in variables) {
    document.documentElement.style.setProperty(`--${value}`, variables[value]);
  }
}

function flattenObject(
  obj: { [key: string]: any },
  parent: string = '',
  res: { [key: string]: any } = {}
) {
  for (let key in obj) {
    let propName = parent ? parent + '-' + key : key;
    if (typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
      flattenObject(obj[key], propName, res);
    } else {
      res[propName] = obj[key];
    }
  }
  return res;
}

export function adjustColor(color: string, amount: number) {
  return `#${color
    .replace(/^#/, '')
    .replace(/../g, color =>
      (
        '0' +
        Math.min(255, Math.max(0, parseInt(color, 16) + amount)).toString(16)
      ).substr(-2)
    )}`;
}
