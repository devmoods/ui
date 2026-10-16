import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Profiler } from 'react';
import { renderToString } from 'react-dom/server';

import { DarkModeSwitch } from '.';

import {
  RGBAToHSLA,
  ThemeProvider,
  adjustColor,
  createTheme,
  hexToRGBA,
  useDarkMode,
  useBreakpoints,
  useTokens,
  useTheme,
} from './theme';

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
          "m": "6px",
          "s": "4px",
        },
        "borders": {
          "style": "solid",
          "width": "1px",
        },
        "button": {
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
          "base": "#ffffff",
          "baseText": "#374151",
          "black": "#000",
          "border": "#e5e7eb",
          "danger": "#d2322d",
          "dangerDark": "#be1e19",
          "dangerLight": "#e64641",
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
          "formsTextPlaceholder": "#9ca3af",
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
            "text": "#fff",
          },
          "success": "#047857",
          "successLight": "#d4edda",
          "successTint": "#cae3d0",
          "surface": "#ffffff",
          "tooltipBackground": "#303538",
          "tooltipBorder": "#424548",
          "tooltipText": "#ffffff",
          "warning": "#fbbf24",
          "warningLight": "#fff3cd",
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
    fontSize: '18px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: 'normal',
    height: { s: '40px', m: '48px', l: '56px' },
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
  expect(theme.tokens.colors.gray[40]).toBe('#9ca3af');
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
  expect(theme.tokens.colors.primaryText).toBe('#1f2937');
  expect(theme.tokens.colors.baseText).toBe('#f9fafb');
  expect(theme.tokens.colors.onPrimary).toBe('#111827');
  expect(theme.tokens.colors.formsBackground).toBe('#f9fafb');
  expect(theme.tokens.colors.formsText).toBe('#4b5563');

  const snittfart = createTheme({
    colors: { base: '#911d0a', primary: '#911d0a' },
  });
  expect(snittfart.tokens.colors.surface).toBe('#ffffff');
  expect(snittfart.tokens.colors.primaryText).toBe('#1f2937');
});

test('derives readable text and controls from an explicit dark surface', () => {
  const theme = createTheme({
    colors: { base: '#06131c', surface: '#1e293b' },
  });

  expect(theme.tokens.colors.primaryText).toBe('#f9fafb');
  expect(theme.tokens.colors.formsBackground).toBe('#263143');
  expect(theme.tokens.colors.formsText).toBe('#f9fafb');

  const midtone = createTheme({ colors: { surface: '#777777' } });
  expect(midtone.tokens.colors.primaryText).toBe('#000');
});

test.each([
  ['#ffffff', -20, '#ebebeb'],
  ['#fff', -20, '#ebebeb'],
  ['#fff8', -20, '#ebebeb88'],
  ['rebeccapurple', 20, 'color-mix(in srgb, rebeccapurple, white 7.84%)'],
  ['var(--brand)', -20, 'color-mix(in srgb, var(--brand), black 7.84%)'],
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
});

test('hexToRGBA illegal', () => {
  expect(() => hexToRGBA('')).toThrow();
  expect(() => hexToRGBA('#ggg')).toThrow();
});

describe('<ThemeProvider />', () => {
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

  test('uses an explicitly supplied dark theme', async () => {
    const lightTheme = createTheme({ colors: { primary: '#111111' } });
    const darkTheme = createTheme({ colors: { primary: '#eeeeee' } });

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
    expect(meta).toHaveAttribute('content', '#123456');

    root.style.removeProperty('--colors-primary');
    root.style.removeProperty('color-scheme');
    document.body.removeAttribute('data-mode');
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
});
