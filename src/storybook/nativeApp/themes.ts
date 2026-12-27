import { createTheme, nativeLook } from '../../index';

const amber = { warning: '#ffb61e', onWarning: '#201809' };

export const light = createTheme({
  ...nativeLook,
  id: 'native-app',
  colors: {
    ...amber,
    primary: '#305eb6',
    base: '#f1f3f6',
    surface: '#ffffff',
    primaryText: '#171a22',
    warningText: '#995100',
  },
});

export const dark = createTheme({
  ...nativeLook,
  id: 'native-app-dark',
  colors: {
    ...amber,
    primary: '#91bbff',
    base: '#101216',
    surface: '#1b1e24',
    primaryText: '#f5f6f9',
    warningText: '#ffbf4b',
  },
});
