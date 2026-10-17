import { type CSSProperties } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { createTheme, useDarkMode, useTokens } from './theme';
import { flatten } from './utils';

export const Intro = () => {
  const tokens = useTokens();
  const colors = flatten(tokens.colors);
  const colorKeys = Object.keys(colors).sort();

  return (
    <div>
      <Stack spacing="none">
        {colorKeys.map((color) => {
          return (
            <Stack
              key={color}
              horizontal
              justifyContent="space-between"
              alignItems="center"
              style={{ backgroundColor: `var(--colors-${color})` }}
            >
              <div
                style={{
                  padding: '8px',
                  color: 'rgba(0, 0, 0, 0.5)',
                }}
                className="dmk-text-500"
              >
                {color}
              </div>
              <div
                style={{
                  backgroundColor: 'var(--colors-surface)',
                  borderRadius: 4,
                  padding: '2px 4px',
                }}
              >
                <code>{colors[color]}</code>
              </div>
            </Stack>
          );
        })}
      </Stack>
    </div>
  );
};

const lightTheme = createTheme({
  id: 'explicit-light-story',
  colors: { base: '#f8fafc', primary: '#2563eb' },
});
const darkTheme = createTheme({
  id: 'explicit-dark-story',
  colors: { base: '#0f172a', surface: '#1e293b', primary: '#93c5fd' },
});

/**
 * A nested `ThemeProvider` sets its variables on `:root` and would theme the
 * whole page. Setting the variables on an element scopes them to the preview.
 */
function themeStyle(theme: typeof lightTheme) {
  return Object.fromEntries(
    Object.entries(flatten(theme.tokens as any))
      .filter(([, token]) => token != null)
      .map(([key, token]) => [`--${key}`, String(token)]),
  ) as CSSProperties;
}

export const ExplicitDarkTheme = () => {
  const [darkMode, setDarkMode] = useDarkMode();
  return (
    <div
      style={{
        ...themeStyle(darkMode ? darkTheme : lightTheme),
        background: 'var(--colors-surface)',
        color: 'var(--colors-primary-text)',
        padding: 24,
      }}
    >
      <p>
        This preview uses <code>darkTheme</code> in dark mode, like{' '}
        <code>{'<ThemeProvider theme={light} darkTheme={dark} />'}</code>.
      </p>
      <Button onClick={() => setDarkMode((current) => !current)}>
        Switch to {darkMode ? 'light' : 'dark'} mode
      </Button>
    </div>
  );
};
