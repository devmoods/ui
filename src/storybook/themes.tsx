import { createTheme } from '../theme';

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

const tronLegacy = createTheme({
  id: 'storybook-tron-legacy',
  fonts: {
    base: 'Inter',
  },
  colors: {
    base: '#06131c',
    baseText: '#b9e8f0',
    primaryText: '#d9faff',
    primary: '#00d9f5',
    secondary: '#ff9f1c',
    danger: '#ff4567',
    warning: '#ffb52e',
    warningTint: '#6b460c',
    warningLight: '#291d0c',
    success: '#00c896',
    successTint: '#075844',
    successLight: '#08271f',
    info: '#46dff5',
    infoTint: '#0b5361',
    infoLight: '#092730',
    white: '#0a1e2a',
    gray: {
      '05': '#081923',
      10: '#0c2430',
      20: '#123744',
      30: '#1b5260',
      40: '#3f7480',
      50: '#6d98a1',
      60: '#9cc0c6',
      70: '#bed8dc',
      80: '#d8e9eb',
      90: '#eef8f9',
      95: '#f8ffff',
    },
    formsBorderRadius: '2px',
    formsBorderWidth: '1px',
    formsBorder: '#1b5260',
    formsBorderHover: '#00d9f5',
    formsBorderFocus: '#00d9f5',
    formsBorderDisabled: '#24434d',
    formsBorderError: '#ff4567',
    formsBackground: '#081923',
    formsBackgroundHover: '#0c2430',
    formsBackgroundFocus: '#0c2430',
    formsBackgroundDisabled: '#10232c',
    formsBackgroundError: '#2d111b',
    formsText: '#d9faff',
    formsTextDisabled: '#6d98a1',
    formsTextError: '#ffd6df',
    formsTextPlaceholder: '#6d98a1',
    formsError: '#ff6c88',
    formsShadow: '0 0 0 1px rgba(0, 217, 245, 0.08)',
  },
  shadows: {
    elevation1:
      '0 0 0 1px rgba(0, 217, 245, 0.2), 0 4px 16px rgba(0, 217, 245, 0.08)',
    elevation2:
      '0 0 0 1px rgba(0, 217, 245, 0.3), 0 8px 28px rgba(0, 217, 245, 0.12)',
  },
  borderRadius: {
    s: '2px',
    m: '3px',
  },
  focusRing: {
    color: 'rgba(0, 217, 245, 0.65)',
    width: '2px',
  },
});

export const themes = {
  default: createTheme({}),
  'tron-legacy': tronLegacy,
  snittfart: createTheme({
    fonts: {
      base: 'Noto Sans TC',
    },
    colors: {
      primary: '#911d0a',
      base: '#911d0a',
      formsBorderRadius: '6px',
      formsBorderWidth: '1px',
      formsBorder: '#e4e4e4',
      formsBorderBackground: '#f1f2f3',
    },
    focusRing: {
      color: '#e9958c',
    },
  }),
  stonks: createTheme({
    fonts: {
      base: 'Inter',
    },
    colors: {
      primary: '#454545',
      formsBorderRadius: '6px',
      formsBorderWidth: '0px',
      formsBackground: '#f2f2f2',
      formsBackgroundHover: '#f0f0f0',
    },
    cursor: {
      pointer: 'normal',
    },
  }),
  groceries: createTheme({
    colors: {
      base: '#ffffff',
      primary: '#2c313b',
      formsBorderRadius: '6px',
      formsBorderWidth: '0px',
      formsBackground: '#f2f2f2',
      formsBackgroundHover: '#f0f0f0',
    },
    focusRing: {
      color: 'rgba(0, 0, 0, .7)',
      width: '2px',
    },
  }),
  untzuntz: createTheme({
    fonts: {
      base: 'Noto Sans TC',
    },
    colors: {
      primary: '#603e72',
      formsBorderRadius: '6px',
      formsBorderWidth: '2px',
      formsBorder: '#e1e1e1',
    },
    focusRing: {
      color: '#b076cf',
      width: '3px',
    },
  }),
  ...Object.fromEntries(
    exampleColors.map((color) => [
      `color-${color}`,
      createTheme({ colors: { primary: color } }),
    ]),
  ),
};
