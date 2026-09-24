# @devmoods/ui

> All of the lights. React components, hooks and other utils for building great web applications.

```
npm install @devmoods/ui
```

## Theming

Import the component styles, create a theme, and place `ThemeProvider` near the
root of the application:

```tsx
import '@devmoods/ui/styles.css';
import { ThemeProvider, createTheme } from '@devmoods/ui';

const theme = createTheme({
  colors: {
    primary: '#2563eb',
    gray: { 50: '#64748b' },
  },
  spacing: { page: '2rem' },
});

export function App() {
  return <ThemeProvider theme={theme}>{/* application */}</ThemeProvider>;
}
```

Theme values are exposed as CSS custom properties using kebab-case paths, such
as `--colors-primary`, `--colors-gray-50`, and `--spacing-page`. Custom token
groups are supported and retained in the type returned by `createTheme`.
`colors.base` controls the browser theme color and branded header. The page and
component backgrounds use `colors.surface`, which defaults to white; set it
explicitly when creating a dark surface theme.

Components can access typed CSS variable references with `useTokens`. Supply
the application theme type when accessing custom tokens:

```tsx
import { useTokens } from '@devmoods/ui';

type AppTheme = typeof theme;

function Example() {
  const tokens = useTokens<AppTheme>();
  return <div style={{ color: tokens.colors.primary }} />;
}
```

`primary`, `secondary`, and `danger` accept hex values or other CSS colors.
Light and dark variants are generated automatically; explicitly supplied
variants such as `primaryLight` take precedence.

Set `allowDarkMode` to let `useDarkMode` switch between the light theme and the
automatically generated dark theme. Pass a `darkTheme` created with `createTheme`
to specify its colors and other tokens explicitly. `respectDefaultDarkMode` uses
the operating system preference when no saved preference exists.

## Benchmarks

Run `pnpm bench:forms` to measure form validation and update performance. See the
[benchmark guide](src/forms/benchmarks/README.md) for workloads, saved baselines,
and comparison commands.

## Inspiration

In alphabetic order.

- [Ariakit](https://ariakit.org/)
- [Blueprint](https://blueprintjs.com/)
- [Chakra UI](https://chakra-ui.com/)
- [Evergreen](https://evergreen.segment.com/)
- [Grommet](https://v2.grommet.io/)
- [Headless UI](https://headlessui.com/)
- [Material UI](https://mui.com/material-ui/getting-started/overview/)
- [Radix](https://www.radix-ui.com/)
- [React Aria](https://react-spectrum.adobe.com/react-aria/)
- [Reakit](https://reakit.io/)
