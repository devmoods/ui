import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DarkModeSwitch } from '.';
import {
  RGBAToHSLA,
  ThemeProvider,
  createTheme,
  hexToRGBA,
  useTokens,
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
        "colors": {
          "amber": {
            "05": "#fffbeb",
            "10": "#fef3c7",
            "20": "#fde68a",
            "30": "#fcd34d",
            "40": "#fbbf24",
            "50": "#f59e0b",
            "60": "#d97706",
            "70": "#b45309",
            "80": "#92400e",
            "90": "#78350f",
            "95": "#451a03",
          },
          "base": "#ffffff",
          "baseText": "#374151",
          "blue": {
            "05": "#eff6ff",
            "10": "#dbeafe",
            "20": "#bfdbfe",
            "30": "#93c5fd",
            "40": "#60a5fa",
            "50": "#3b82f6",
            "60": "#2563eb",
            "70": "#1d4ed8",
            "80": "#1e40af",
            "90": "#1e3a8a",
            "95": "#172554",
          },
          "cyan": {
            "05": "#ecfeff",
            "10": "#cffafe",
            "20": "#a5f3fc",
            "30": "#67e8f9",
            "40": "#22d3ee",
            "50": "#06b6d4",
            "60": "#0891b2",
            "70": "#0e7490",
            "80": "#155e75",
            "90": "#164e63",
            "95": "#083344",
          },
          "danger": "#d2322d",
          "dangerDark": "#b22b26",
          "dangerDarker": "#991b1b",
          "dangerLight": "#d9514d",
          "dangerLighter": "#fecaca",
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
          "green": {
            "05": "#f0fdf4",
            "10": "#dcfce7",
            "20": "#bbf7d0",
            "30": "#86efac",
            "40": "#4ade80",
            "50": "#22c55e",
            "60": "#16a34a",
            "70": "#15803d",
            "80": "#166534",
            "90": "#14532d",
            "95": "#052e16",
          },
          "info": "#2563eb",
          "infoDark": "#1e40af",
          "infoLight": "#dbeafe",
          "infoTint": "#bfdbfe",
          "linkText": "#0074d9",
          "primary": "#0074d9",
          "primaryDark": "#0062b8",
          "primaryDarker": "#005198",
          "primaryLight": "#068bff",
          "primaryLighter": "#329fff",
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
          "secondaryDark": "#8daa3c",
          "secondaryLight": "#b0ca68",
          "selection": {
            "background": "#007eed",
            "text": "#fff",
          },
          "success": "#16a34a",
          "successDark": "#166534",
          "successLight": "#dcfce7",
          "successTint": "#bbf7d0",
          "warning": "#f59e0b",
          "warningDark": "#b45309",
          "warningLight": "#fef3c7",
          "warningTint": "#fde68a",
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
});

describe('<ThemeProvider />', () => {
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
      <ThemeProvider theme={theme}>
        <DarkModeSwitch />
      </ThemeProvider>,
    );

    expect(document.body).toHaveAttribute('data-mode', 'light');
    await userEvent.click(screen.getByRole('button'));
    expect(document.body).toHaveAttribute('data-mode', 'dark');
    await userEvent.click(screen.getByRole('button'));
    expect(document.body).toHaveAttribute('data-mode', 'light');
  });
});
