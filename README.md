# @devmoods/ui

React components, hooks and themes for building forms, tables and responsive
layouts. Try the sample shop to search for a product and edit its price.
The editor opens as a dialog on desktop and a swipeable sheet on phones.

**[Try the shop and copy the code](https://devmoods.com/)** · [Getting started](https://devmoods.com/guides/getting-started) · [Forms](https://devmoods.com/components/Forms) · [Tables](https://devmoods.com/components/Table) · [Layouts](https://devmoods.com/components/Layout) · [App guide](llms.txt)

## Quick start

Use React and React DOM 19.2 or newer with an ESM bundler.

```sh
pnpm add @devmoods/ui react-icons
```

Import both stylesheets once at the root of your app. This signup form
uses `ThemeProvider` for styling and `ToastProvider` for confirmation.

```tsx
import '@devmoods/ui/global.css'; // reset, page background, text and spacing classes
import '@devmoods/ui/styles.css'; // component styles
import {
  Button,
  Input,
  Stack,
  Text,
  ThemeProvider,
  ToastProvider,
  createTheme,
  useToast,
} from '@devmoods/ui';

const theme = createTheme({ colors: { primary: '#2563eb' } });

function Signup() {
  const toast = useToast();
  return (
    <Stack
      as="form"
      spacing="m"
      padding="l"
      onSubmit={(event) => {
        event.preventDefault();
        toast({ title: 'Welcome!', description: 'Done.' });
      }}
    >
      <Text as="h1" variant="title1">
        Join us
      </Text>
      <Input label="Email" name="email" type="email" required />
      <Stack horizontal justifyContent="flex-end" spacing="s">
        <Button type="reset" variant="text">
          Cancel
        </Button>
        <Button type="submit">Sign up</Button>
      </Stack>
    </Stack>
  );
}

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <ToastProvider>
        <Signup />
      </ToastProvider>
    </ThemeProvider>
  );
}
```

The demo loads Inter for body text and Plus Jakarta Sans for headings.
Load those fonts yourself to match it, or use your own fonts in the theme.

## What is in the box

| Area     | Components and hooks                                                                                                                                                                                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout   | `Stack`, `Spacer`, `Grid`, `Panel`, `Card`, `LinkOverlay`, `Divider`, `Hero`, `Footer`, `ResponsiveSidebarAppLayout`, `ResponsiveMobileAppLayout`, `MobileNavigationStack` with `createStackHistory`, `MobilePage`, `useKeyboard`, `FloatingBar`, `FloatingButton`, `MobileTabBar` |
| Actions  | `Button`, `DropdownMenu`, `ShareButton`, `DarkModeSwitch`, `HamburgerButton`                                                                                                                                                                                                       |
| Inputs   | `Input`, `NumberInput`, `OtpInput`, `Counter`, `SearchInput`, `MessageInput`, `Select`, `Picker`, `Combobox`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `SegmentedControl`, `Switch`, `Slider`, `Rating`, `FileInput`, `UploadList`, `FieldSet` with `Legend`                     |
| Dates    | `Calendar`, `DateRangeCalendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `RelativeTime`                                                                                                                                                                   |
| Overlays | `Modal`, `Dialog`, `ConfirmProvider` with `useConfirm`, `PromptProvider` with `usePrompt`, `ActionSheetProvider` with `useActionSheet`, `CommandPalette`, `Popover`, `Tooltip`, `ToastProvider` with `useToast`, `ImageLightbox`                                                   |
| Display  | `Text`, `Alert`, `Badge`, `NotificationBadge`, `Avatar`, `Image`, `Skeleton`, `ProgressBar`, `CircularProgress`, `Loader`, `PullToRefresh`, `Tabs`, `Accordion`, `ListGroup`, `ScrollToEndButton`, `EmptyState`, `LoadError`, `DescriptionList`, `Money`, `Stat`, `Sparkline`      |
| Data     | `Table`, `SmartTable`, `useSorting`, `usePaginationControls`, `useTableRowSelection`, `TableFilterPanel`, `TableColumnMenu`, `Spreadsheet`                                                                                                                                         |
| Theme    | `ThemeProvider`, `createTheme`, `nativeLook`, `ThemePicker`, `ThemeScope`, `LocaleProvider`, `useLocale`, `useFormat`, `HapticsProvider`, `useHaptic`                                                                                                                              |
| Other    | `ErrorBoundary`, `ClientOnly`, `VisuallyHidden`, `useQuery`, `useMutation`, `useStorageState`, `useMedia`, `useIsStandalone`, `useResponsiveValue`, `useCopyableText`, `useHotkeys`, `useInView`, `useElementSize`, `useStickToEnd`, `useForkedRef`                                |

Subpath: `@devmoods/ui/format` for date and currency helpers.

Schema-driven forms moved to `@devmoods/forms` and `@devmoods/forms-ui`.
"Schema forms" in the [guide](llms.txt) says how to move an app to them.

The components can be rendered from React Server Components (Next.js App
Router). See "Next.js and Server Components" in the [guide](llms.txt) for
what works where, links with `as={Link}`, and page titles.

Run the demo locally with `pnpm install` and `pnpm start` in this repo.
The gallery themes are examples of what you can build with `createTheme`.

## Building with an AI agent

The package ships a full usage guide for agents:
[`llms.txt`](llms.txt). It has the rules for good results, every
component with a working example, an app shell, data loading, tables,
and theming. All examples are type-checked against the
library in CI (`pnpm check:docs`).

Tell your agent to use it. Add this to the `AGENTS.md` or `CLAUDE.md` of
your app:

```md
## UI

Build the UI with `@devmoods/ui`. Before writing UI code, read
`node_modules/@devmoods/ui/llms.txt` and follow its rules and examples.
```

## Layout

Build layouts with `Stack` instead of custom flexbox CSS. Spacing props take
a token from the theme (`none`, `xxs`, `xs`, `s`, `m`, `l`, `xl`, `xxl`), and
every prop can change per breakpoint with an array for phone, tablet and
desktop:

```tsx
import { Card, Stack } from '@devmoods/ui';

export function Plans() {
  return (
    <Stack horizontal={[false, true, true]} spacing={['s', 'm', 'xl']}>
      <Card title="Free" description="For trying it out." />
      <Card title="Pro" description="For teams." />
    </Stack>
  );
}
```

Use `Text` for headings and text in the theme's sizes:

```tsx
import { Text } from '@devmoods/ui';

export function OrdersHeading() {
  return (
    <>
      <Text as="h2" variant="title2">
        Orders
      </Text>
      <Text variant="footnote" muted>
        Updated today
      </Text>
    </>
  );
}
```

`global.css` also has classes for text (`dmk-text-title1`, `dmk-text-muted`,
…) and spacing (`dmk-margin-top-m`, `dmk-padding-l`, …).

## Tips for great results

The [guide](llms.txt) has the full list. The most important ones:

- Use theme tokens for every color, space and radius:
  `var(--colors-primary)`, `var(--spacing-m)`, `var(--border-radius-m)`. Use
  `var(--colors-surface)` for backgrounds, so dark themes work.
- Let components do the work: overlays, menus, tabs and tooltips handle focus,
  Escape and ARIA for you, and many panels can be swiped away on touch
  screens.
- Give every field a `label`, and every icon-only button an `aria-label`.
- Try the app in dark mode (`allowDarkMode` on `ThemeProvider`) and at phone
  width before shipping.

## Theming

Import the component styles, create a theme, and place `ThemeProvider` near the
root of the application:

```tsx
import '@devmoods/ui/styles.css';
import { ThemeProvider, createTheme } from '@devmoods/ui';
import { type ReactNode } from 'react';

export const theme = createTheme({
  colors: {
    primary: '#2563eb',
    gray: { 50: '#64748b' },
  },
  spacing: { page: '2rem' },
});

export function App({ children }: { children: ReactNode }) {
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
```

Theme values are exposed as CSS custom properties using kebab-case paths, such
as `--colors-primary`, `--colors-gray-50`, and `--spacing-page`. Custom token
groups are supported and retained in the type returned by `createTheme`.
`colors.base` controls the browser theme color and branded header. The page and
component backgrounds use `colors.surface`, which defaults to white; set it
explicitly when creating a dark surface theme.

Use `theme.heroBackground` for the CSS background of a tinted `Hero`.
Adjust `theme.heroTitleWeight` for a heading font with a single weight.
Set `button.containedShadow` and `button.containedActiveShadow` to give
filled buttons a shadow at rest and while pressed.

The default look is bold: a near-black primary color, slate grays, round
corners, soft shadows, Plus Jakarta Sans headings and 44px buttons. To keep the
deep teal primary color of the previous versions, use
`createTheme({ colors: { primary: '#0f766e' } })`. `classicTheme` is the older
look with a bright blue and gray fields: use `createTheme(classicTheme)`, or
spread `classicTheme` into your own theme.

Components can access typed CSS variable references with `useTokens`. Supply
the application theme type when accessing custom tokens:

```tsx
import { createTheme, useTokens } from '@devmoods/ui';

const theme = createTheme({ colors: { brand: '#ea580c' } });
type AppTheme = typeof theme;

function Example() {
  const tokens = useTokens<AppTheme>();
  return <div style={{ color: tokens.colors.brand }}>Hello</div>;
}
```

`primary`, `secondary`, and `danger` accept hex values or other CSS colors.
Light and dark variants are generated automatically; explicitly supplied
variants such as `primaryLight` take precedence.

Set `allowDarkMode` to let `useDarkMode` switch between the light theme and the
automatically generated dark theme. Pass a `darkTheme` created with `createTheme`
to specify its colors and other tokens explicitly. `respectDefaultDarkMode` uses
the operating system preference when no saved preference exists.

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
