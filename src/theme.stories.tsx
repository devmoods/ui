import { Button } from './Button';
import { Stack } from './Layout';
import { ThemeProvider, createTheme, useDarkMode, useTokens } from './theme';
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
                  backgroundColor: 'var(--colors-white)',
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

function ExplicitDarkThemePreview() {
  const [darkMode, setDarkMode] = useDarkMode();
  return (
    <div
      style={{
        background: 'var(--colors-surface)',
        color: 'var(--colors-primary-text)',
        padding: 24,
      }}
    >
      <p>This surface and its text come from the selected theme.</p>
      <Button onClick={() => setDarkMode((current) => !current)}>
        Switch to {darkMode ? 'light' : 'dark'} mode
      </Button>
    </div>
  );
}

export const ExplicitDarkTheme = () => (
  <ThemeProvider theme={lightTheme} darkTheme={darkTheme} allowDarkMode>
    <ExplicitDarkThemePreview />
  </ThemeProvider>
);
