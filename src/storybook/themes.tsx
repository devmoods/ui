import { createTheme } from '../theme';

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

export const themes = {
  default: createTheme({}),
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
