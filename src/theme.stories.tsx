import { Button } from './Button';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { createTheme, useDarkMode, useTokens } from './theme';
import { ThemeScope } from './ThemeScope';
import { flatten } from './utils';

const GROUPS: [string, RegExp][] = [
  ['Page and text', /^(base|surface|border|black|white|link|active|selection)/],
  ['Brand', /^(primary|secondary|on-primary)/],
  ['Messages', /^(danger|success|warning|info|on-)/],
  ['Form fields', /^forms-/],
  ['Tooltip', /^tooltip-/],
  ['Gray scale', /^gray-/],
  ['Red scale', /^red-/],
];

// Some tokens under `colors` are sizes or shadows, not colors.
const NOT_A_COLOR = /(padding|radius|width|shadow)$/;

/**
 * All color tokens of the current theme, grouped. Use them in your own CSS
 * as `var(--colors-…)`, so your styles follow the theme and dark mode. Pick
 * another theme in the top bar to compare.
 */
export function ColorTokens() {
  const tokens = useTokens();
  const keys = Object.keys(flatten(tokens.colors))
    .filter((key) => !NOT_A_COLOR.test(key))
    .sort();
  // Each key goes in the first group that matches it.
  const groupOf = (key: string) =>
    GROUPS.find(([, pattern]) => pattern.test(key))?.[0] ?? 'Other';
  const groups = [...GROUPS.map(([name]) => name), 'Other'].map(
    (name) => [name, keys.filter((key) => groupOf(key) === name)] as const,
  );

  return (
    <Stack spacing="l">
      {groups
        .filter(([, group]) => group.length > 0)
        .map(([name, group]) => (
          <Stack key={name} spacing="s">
            <h3 className="dmk-text-headline">{name}</h3>
            <Grid minItemWidth={220} spacing="s">
              {group.map((key) => (
                <Stack
                  key={key}
                  horizontal
                  spacing="s"
                  alignItems="center"
                  style={{ minWidth: 0 }}
                >
                  <span
                    style={{
                      flex: 'none',
                      width: 32,
                      height: 32,
                      borderRadius: 'var(--border-radius-s)',
                      border: '1px solid var(--colors-border)',
                      background: `var(--colors-${key})`,
                    }}
                  />
                  <code
                    className="dmk-text-footnote"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    --colors-{key}
                  </code>
                </Stack>
              ))}
            </Grid>
          </Stack>
        ))}
    </Stack>
  );
}

const lightTheme = createTheme({
  id: 'explicit-light-story',
  colors: { base: '#f8fafc', primary: '#2563eb' },
});
const darkTheme = createTheme({
  id: 'explicit-dark-story',
  colors: { base: '#0f172a', surface: '#1e293b', primary: '#93c5fd' },
});

/**
 * Your own dark theme. By default, dark mode is made from your theme with
 * `convertToDarkTheme`. To choose the dark colors yourself, give
 * `<ThemeProvider theme={light} darkTheme={dark} allowDarkMode>`. The button
 * turns dark mode on and off for the whole page, and the preview shows the
 * theme that `ThemeProvider` would use.
 */
export function OwnDarkTheme() {
  const [darkMode, setDarkMode] = useDarkMode();

  return (
    <ThemeScope
      theme={darkMode ? darkTheme : lightTheme}
      style={{
        maxWidth: 480,
        padding: 'var(--spacing-l)',
        borderRadius: 'var(--border-radius-m)',
        background: 'var(--colors-base)',
      }}
    >
      <Stack spacing="m">
        <Panel>
          <h3 className="dmk-text-headline">Order #1043</h3>
          <p className="dmk-text-muted">
            On its way to Storgata 12, Oslo. Arrives on Thursday.
          </p>
        </Panel>
        <Stack horizontal wrap spacing="s">
          <Button>Track parcel</Button>
          <Button
            variant="outlined"
            onClick={() => setDarkMode((current) => !current)}
          >
            Switch to {darkMode ? 'light' : 'dark'} mode
          </Button>
        </Stack>
      </Stack>
    </ThemeScope>
  );
}
