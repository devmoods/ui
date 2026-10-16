import { createTheme } from '../theme';

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

const tronLegacy = createTheme({
  id: 'storybook-tron-legacy',
  fonts: {
    base: 'Inter',
  },
  colors: {
    base: '#06131c',
    surface: '#06131c',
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
      40: '#5a8c97',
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

const brutalist = createTheme({
  id: 'storybook-brutalist',
  fonts: {
    base: 'Space Grotesk',
  },
  colors: {
    base: '#ffe14d',
    surface: '#fffdf5',
    primary: '#111111',
    secondary: '#ff3d7f',
    danger: '#e60023',
    success: '#00a651',
    info: '#0057ff',
    border: '#111111',
    tooltipBackground: '#111111',
    tooltipBorder: '#111111',
    selection: {
      background: '#111111',
      text: '#ffe14d',
    },
    formsBorderRadius: '0px',
    formsBorderWidth: '3px',
    formsPadding: '10px',
    formsBorder: '#111111',
    formsBorderHover: '#111111',
    formsBorderFocus: '#111111',
    formsBackground: '#ffffff',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#111111',
    formsTextPlaceholder: '#6b6b6b',
    formsShadow: '4px 4px 0 #111111',
  },
  shadows: {
    elevation1: '4px 4px 0 #111111',
    elevation2: '8px 8px 0 #111111',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: '#ff3d7f',
    width: '4px',
  },
  borders: {
    width: '2px',
  },
  button: {
    fontSize: '15px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    height: {
      s: '40px',
    },
  },
});

const editorial = createTheme({
  id: 'storybook-editorial',
  fonts: {
    base: 'Inter',
    heading: 'Fraunces',
  },
  colors: {
    base: '#f4efe6',
    surface: '#faf7f0',
    primaryText: '#2e261d',
    primary: '#7a2e1c',
    secondary: '#2f4f4f',
    danger: '#a4161a',
    success: '#386641',
    info: '#1d3557',
    border: '#d9cdb6',
    gray: {
      '05': '#f6f1e7',
      10: '#efe8da',
      20: '#e2d8c3',
      30: '#cbbfa8',
      40: '#a8997e',
      50: '#857559',
      60: '#5f5240',
      70: '#43392c',
      80: '#2e261d',
      90: '#1f1a14',
      95: '#120f0b',
    },
    tooltipBackground: '#2e261d',
    tooltipBorder: '#2e261d',
    tooltipText: '#faf7f0',
    formsBorderRadius: '0px',
    formsBorderWidth: '1px',
    formsPadding: '10px',
    formsBorder: '#cbbfa8',
    formsBorderHover: '#7a2e1c',
    formsBorderFocus: '#7a2e1c',
    formsBackground: '#faf7f0',
    formsBackgroundHover: '#fffdf8',
    formsBackgroundFocus: '#fffdf8',
    formsText: '#2e261d',
    formsTextPlaceholder: '#a8997e',
    formsShadow: 'none',
  },
  spacing: {
    xs: '6px',
    s: '10px',
    m: '20px',
    l: '32px',
    xl: '48px',
    xxl: '96px',
  },
  shadows: {
    elevation1: '0 0 0 1px #e2d8c3',
    elevation2: '0 0 0 1px #e2d8c3, 0 18px 32px -18px rgba(67, 57, 44, 0.35)',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: 'rgba(122, 46, 28, 0.35)',
    width: '3px',
  },
  typography: {
    scale: 1.08,
  },
  button: {
    fontSize: '15px',
    fontWeight: 500,
    letterSpacing: '0.02em',
  },
});

const bubblegum = createTheme({
  id: 'storybook-bubblegum',
  fonts: {
    base: 'Fredoka',
  },
  colors: {
    base: '#ff7eb6',
    surface: '#fff7fb',
    primary: '#ff3d97',
    secondary: '#7c5cff',
    danger: '#ff4d4f',
    warning: '#ffc53d',
    success: '#2fd47a',
    info: '#38bdf8',
    border: '#ffd1e6',
    gray: {
      '05': '#fff0f7',
      10: '#ffe4f1',
      20: '#ffd1e6',
      30: '#ffb3d4',
      40: '#e58fb5',
      50: '#b86a8d',
      60: '#8c4d6a',
      70: '#66354c',
      80: '#45222f',
      90: '#2b141d',
      95: '#18090f',
    },
    tooltipBackground: '#7c5cff',
    tooltipBorder: '#7c5cff',
    selection: {
      background: '#7c5cff',
    },
    formsBorderRadius: '18px',
    formsBorderWidth: '2px',
    formsPadding: '12px',
    formsBorder: '#ffd1e6',
    formsBorderHover: '#ff9fcb',
    formsBorderFocus: '#ff3d97',
    formsBackground: '#ffffff',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#66354c',
    formsTextPlaceholder: '#e58fb5',
    formsShadow: '0 4px 0 #ffd1e6',
  },
  spacing: {
    xs: '6px',
    s: '10px',
    m: '18px',
    l: '28px',
    xl: '40px',
  },
  shadows: {
    elevation1: '0 8px 24px -10px rgba(255, 61, 151, 0.45)',
    elevation2: '0 16px 40px -12px rgba(124, 92, 255, 0.45), 0 4px 0 #ffd1e6',
  },
  borderRadius: {
    s: '12px',
    m: '24px',
  },
  focusRing: {
    color: 'rgba(124, 92, 255, 0.55)',
    width: '4px',
  },
  borders: {
    width: '2px',
  },
  button: {
    fontSize: '17px',
    height: {
      s: '40px',
      m: '52px',
      l: '64px',
    },
  },
});

const terminal = createTheme({
  id: 'storybook-terminal',
  fonts: {
    base: 'JetBrains Mono',
  },
  colors: {
    base: '#000000',
    surface: '#050805',
    baseText: '#39ff14',
    primaryText: '#b6ffb0',
    primary: '#39ff14',
    secondary: '#ffb000',
    danger: '#ff3b3b',
    warning: '#ffb000',
    warningTint: '#5c4100',
    warningLight: '#1f1600',
    success: '#39ff14',
    successTint: '#145c07',
    successLight: '#0a1f06',
    info: '#00e5ff',
    infoTint: '#005561',
    infoLight: '#001f23',
    white: '#000000',
    gray: {
      '05': '#081008',
      10: '#0c1a0c',
      20: '#133013',
      30: '#1f5f1f',
      40: '#3f9f3f',
      50: '#4fae4f',
      60: '#7fd47f',
      70: '#a6eaa6',
      80: '#c8f7c8',
      90: '#e4ffe4',
      95: '#f4fff4',
    },
    linkText: '#00e5ff',
    border: '#1f5f1f',
    tooltipBackground: '#000000',
    tooltipBorder: '#39ff14',
    tooltipText: '#39ff14',
    selection: {
      background: '#39ff14',
      text: '#000000',
    },
    formsBorderRadius: '0px',
    formsBorderWidth: '1px',
    formsBorder: '#1f5f1f',
    formsBorderHover: '#39ff14',
    formsBorderFocus: '#39ff14',
    formsBorderDisabled: '#133013',
    formsBorderError: '#ff3b3b',
    formsBackground: '#000000',
    formsBackgroundHover: '#081008',
    formsBackgroundFocus: '#081008',
    formsBackgroundDisabled: '#050805',
    formsBackgroundError: '#1f0505',
    formsText: '#b6ffb0',
    formsTextDisabled: '#2f8a2f',
    formsTextError: '#ffd0d0',
    formsTextPlaceholder: '#3f9f3f',
    formsError: '#ff3b3b',
    formsShadow: 'none',
  },
  shadows: {
    elevation1: '0 0 0 1px #1f5f1f, 0 0 12px rgba(57, 255, 20, 0.12)',
    elevation2: '0 0 0 1px #39ff14, 0 0 24px rgba(57, 255, 20, 0.25)',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: 'rgba(57, 255, 20, 0.7)',
    width: '1px',
  },
  borders: {
    style: 'dashed',
  },
  typography: {
    scale: 0.94,
  },
  button: {
    fontSize: '14px',
    fontWeight: 500,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
});

const enterprise = createTheme({
  id: 'storybook-enterprise',
  fonts: {
    base: 'IBM Plex Sans',
  },
  colors: {
    base: '#161616',
    surface: '#ffffff',
    primary: '#0f62fe',
    secondary: '#8a3ffc',
    danger: '#da1e28',
    warning: '#f1c21b',
    success: '#24a148',
    info: '#0043ce',
    border: '#e0e0e0',
    gray: {
      '05': '#f4f4f4',
      10: '#e8e8e8',
      20: '#e0e0e0',
      30: '#c6c6c6',
      40: '#a8a8a8',
      50: '#8d8d8d',
      60: '#6f6f6f',
      70: '#525252',
      80: '#393939',
      90: '#262626',
      95: '#161616',
    },
    tooltipBackground: '#393939',
    tooltipBorder: '#393939',
    formsBorderRadius: '0px',
    formsBorderWidth: '1px',
    formsPadding: '6px',
    formsBorder: '#8d8d8d',
    formsBorderHover: '#525252',
    formsBorderFocus: '#0f62fe',
    formsBackground: '#f4f4f4',
    formsBackgroundHover: '#e8e8e8',
    formsBackgroundFocus: '#ffffff',
    formsText: '#161616',
    formsTextPlaceholder: '#a8a8a8',
    formsShadow: 'none',
  },
  spacing: {
    xxs: '1px',
    xs: '2px',
    s: '4px',
    m: '8px',
    l: '12px',
    xl: '16px',
    xxl: '32px',
  },
  shadows: {
    elevation1: '0 1px 2px rgba(0, 0, 0, 0.3)',
    elevation2: '0 2px 6px rgba(0, 0, 0, 0.3)',
  },
  borderRadius: {
    s: '0px',
    m: '2px',
  },
  focusRing: {
    color: '#0f62fe',
    width: '2px',
  },
  cursor: {
    pointer: 'default',
  },
  typography: {
    scale: 0.875,
  },
  button: {
    fontSize: '14px',
    fontWeight: 400,
    height: {
      s: '28px',
      m: '40px',
      l: '48px',
    },
  },
});

/**
 * Uses modern CSS colors (oklch) instead of hex. Derived colors fall back to
 * `color-mix()`, so the theme still gets hover and active states.
 */
const aurora = createTheme({
  id: 'storybook-aurora',
  fonts: {
    base: 'Outfit',
  },
  colors: {
    base: 'oklch(0.32 0.09 285)',
    baseText: '#f5f3ff',
    surface: '#fbfaff',
    primary: 'oklch(0.58 0.22 295)',
    secondary: 'oklch(0.78 0.14 185)',
    danger: 'oklch(0.62 0.23 20)',
    success: 'oklch(0.68 0.17 155)',
    info: 'oklch(0.7 0.13 230)',
    linkText: 'oklch(0.5 0.22 295)',
    border: 'oklch(0.92 0.02 290)',
    selection: {
      background: 'oklch(0.78 0.14 185)',
      text: '#1e1b4b',
    },
    tooltipBackground: 'oklch(0.32 0.09 285)',
    tooltipBorder: 'oklch(0.4 0.1 285)',
    formsBorderRadius: '12px',
    formsBorderWidth: '1px',
    formsPadding: '10px',
    formsBorder: 'oklch(0.9 0.03 290)',
    formsBorderHover: 'oklch(0.75 0.1 295)',
    formsBorderFocus: 'oklch(0.58 0.22 295)',
    formsBackground: 'oklch(0.97 0.01 290)',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsShadow: '0 1px 2px oklch(0.58 0.22 295 / 0.12)',
  },
  shadows: {
    elevation1:
      '0 1px 2px oklch(0.32 0.09 285 / 0.08), 0 8px 24px -12px oklch(0.58 0.22 295 / 0.35)',
    elevation2:
      '0 2px 4px oklch(0.32 0.09 285 / 0.1), 0 20px 48px -16px oklch(0.58 0.22 295 / 0.45)',
  },
  borderRadius: {
    s: '8px',
    m: '16px',
  },
  focusRing: {
    color: 'oklch(0.78 0.14 185 / 0.8)',
    width: '3px',
  },
  button: {
    fontSize: '16px',
    fontWeight: 500,
    height: {
      s: '36px',
    },
  },
});

/**
 * 80s neon nights. Hot pink on deep purple, with glowing shadows.
 */
const synthwave = createTheme({
  id: 'storybook-synthwave',
  fonts: {
    base: 'Chakra Petch',
    heading: 'Orbitron',
  },
  colors: {
    base: '#2a0f4f',
    surface: '#160a28',
    baseText: '#ffd6f5',
    primaryText: '#f4e9ff',
    primary: '#ff2bd6',
    onPrimary: '#160a28',
    secondary: '#00f0ff',
    danger: '#ff3864',
    warning: '#ffd319',
    warningTint: '#6b5508',
    warningLight: '#2b220a',
    success: '#3dff9a',
    successTint: '#0f6340',
    successLight: '#0c2a1f',
    info: '#00f0ff',
    infoTint: '#0a5866',
    infoLight: '#0a2433',
    white: '#1f0f38',
    gray: {
      '05': '#1c0d33',
      10: '#25123f',
      20: '#341a57',
      30: '#4a2878',
      40: '#8566b3',
      50: '#9274bd',
      60: '#b49ad6',
      70: '#d0bde8',
      80: '#e5d9f5',
      90: '#f4eeff',
      95: '#fbf8ff',
    },
    linkText: '#00f0ff',
    border: '#3b1f66',
    tooltipBackground: '#0d0518',
    tooltipBorder: '#ff2bd6',
    tooltipText: '#ffd6f5',
    selection: {
      background: '#ff2bd6',
      text: '#160a28',
    },
    formsBorderRadius: '4px',
    formsBorderWidth: '1px',
    formsBorder: '#4a2878',
    formsBorderHover: '#ff2bd6',
    formsBorderFocus: '#00f0ff',
    formsBorderDisabled: '#2f1850',
    formsBorderError: '#ff3864',
    formsBackground: '#1c0d33',
    formsBackgroundHover: '#25123f',
    formsBackgroundFocus: '#25123f',
    formsBackgroundDisabled: '#1a0c2e',
    formsBackgroundError: '#2e0b25',
    formsText: '#f4e9ff',
    formsTextDisabled: '#6d4a9c',
    formsTextError: '#ffd6e0',
    formsTextPlaceholder: '#7d5aa8',
    formsError: '#ff5c80',
    formsShadow: '0 0 12px rgba(255, 43, 214, 0.15)',
  },
  shadows: {
    elevation1:
      '0 0 0 1px rgba(255, 43, 214, 0.35), 0 0 24px rgba(255, 43, 214, 0.18)',
    elevation2:
      '0 0 0 1px rgba(0, 240, 255, 0.5), 0 0 40px rgba(0, 240, 255, 0.2), 0 0 80px rgba(255, 43, 214, 0.15)',
  },
  borderRadius: {
    s: '4px',
    m: '8px',
  },
  focusRing: {
    color: 'rgba(0, 240, 255, 0.75)',
    width: '2px',
  },
  button: {
    fontSize: '15px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
  },
});

/**
 * Calm Nordic blues and snow, like a winter morning by the fjord.
 */
const fjord = createTheme({
  id: 'storybook-fjord',
  fonts: {
    base: 'Nunito',
  },
  colors: {
    base: '#2e3440',
    baseText: '#eceff4',
    surface: '#f5f7fa',
    primaryText: '#2e3440',
    primary: '#5e81ac',
    secondary: '#88c0d0',
    danger: '#bf616a',
    warning: '#ebcb8b',
    success: '#6f9a5b',
    info: '#81a1c1',
    border: '#dde3ea',
    gray: {
      '05': '#f0f3f7',
      10: '#e5e9f0',
      20: '#d8dee9',
      30: '#c3ccd9',
      40: '#a3afc2',
      50: '#7b879b',
      60: '#5c6678',
      70: '#434c5e',
      80: '#3b4252',
      90: '#2e3440',
      95: '#20242c',
    },
    tooltipBackground: '#3b4252',
    tooltipBorder: '#3b4252',
    tooltipText: '#eceff4',
    selection: {
      background: '#88c0d0',
      text: '#2e3440',
    },
    formsBorderRadius: '8px',
    formsBorderWidth: '1px',
    formsPadding: '10px',
    formsBorder: '#d8dee9',
    formsBorderHover: '#a3afc2',
    formsBorderFocus: '#5e81ac',
    formsBackground: '#ffffff',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#2e3440',
    formsTextPlaceholder: '#a3afc2',
    formsShadow: '0 1px 2px rgba(46, 52, 64, 0.06)',
  },
  shadows: {
    elevation1:
      '0 1px 2px rgba(46, 52, 64, 0.06), 0 6px 16px -8px rgba(94, 129, 172, 0.3)',
    elevation2:
      '0 2px 4px rgba(46, 52, 64, 0.08), 0 18px 36px -16px rgba(94, 129, 172, 0.45)',
  },
  borderRadius: {
    s: '6px',
    m: '12px',
  },
  focusRing: {
    color: 'rgba(136, 192, 208, 0.7)',
    width: '3px',
  },
  button: {
    fontSize: '16px',
    fontWeight: 700,
    height: {
      s: '36px',
    },
  },
});

/**
 * Teal desktop, grey bevels and yellow tooltips. Click Start.
 */
const retroOs = createTheme({
  id: 'storybook-retro-os',
  fonts: {
    base: 'Pixelify Sans',
  },
  colors: {
    base: '#008080',
    baseText: '#ffffff',
    surface: '#c0c0c0',
    primaryText: '#000000',
    primary: '#000080',
    onPrimary: '#ffffff',
    secondary: '#008080',
    danger: '#aa0000',
    warning: '#ffff00',
    success: '#008000',
    info: '#000080',
    white: '#ffffff',
    gray: {
      '05': '#dfdfdf',
      10: '#d4d0c8',
      20: '#b5b5b5',
      30: '#a0a0a0',
      40: '#808080',
      50: '#6a6a6a',
      60: '#505050',
      70: '#383838',
      80: '#202020',
      90: '#101010',
      95: '#000000',
    },
    linkText: '#0000ee',
    border: '#808080',
    tooltipBackground: '#ffffe1',
    tooltipBorder: '#000000',
    tooltipText: '#000000',
    selection: {
      background: '#000080',
      text: '#ffffff',
    },
    formsBorderRadius: '0px',
    formsBorderWidth: '0px',
    formsPadding: '6px',
    formsBorder: '#808080',
    formsBorderHover: '#808080',
    formsBorderFocus: '#000080',
    formsBackground: '#ffffff',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsBackgroundDisabled: '#c0c0c0',
    formsText: '#000000',
    formsTextPlaceholder: '#808080',
    formsShadow:
      'inset 1px 1px #808080, inset -1px -1px #ffffff, inset 2px 2px #0a0a0a, inset -2px -2px #dfdfdf',
  },
  shadows: {
    elevation1:
      'inset -1px -1px #0a0a0a, inset 1px 1px #ffffff, inset -2px -2px #808080, inset 2px 2px #dfdfdf',
    elevation2:
      'inset -1px -1px #0a0a0a, inset 1px 1px #ffffff, inset -2px -2px #808080, inset 2px 2px #dfdfdf, 4px 4px 0 rgba(0, 0, 0, 0.35)',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: '#000000',
    width: '1px',
  },
  borders: {
    style: 'dotted',
  },
  cursor: {
    pointer: 'default',
  },
  button: {
    fontSize: '15px',
    fontWeight: 400,
    height: {
      s: '30px',
      m: '40px',
      l: '48px',
    },
  },
});

/**
 * White ink on blueprint paper, with a drafting grid behind it all.
 */
const blueprint = createTheme({
  id: 'storybook-blueprint',
  fonts: {
    base: 'Space Mono',
    heading: 'Space Grotesk',
  },
  colors: {
    base: '#173f78',
    baseText: '#e6f0ff',
    surface: '#1e4f8f',
    primaryText: '#e6f0ff',
    primary: '#ffffff',
    onPrimary: '#1e4f8f',
    secondary: '#ffd166',
    danger: '#ff8a8a',
    warning: '#ffd166',
    warningTint: '#7a6227',
    warningLight: '#3a4a5e',
    success: '#8ef0aa',
    successTint: '#2f7a5c',
    successLight: '#21566e',
    info: '#9fd3ff',
    infoTint: '#2f6aa8',
    infoLight: '#22558f',
    white: '#1e4f8f',
    gray: {
      '05': '#22558f',
      10: '#285e9b',
      20: '#3a6ea8',
      30: '#5a88bd',
      40: '#7fa3cf',
      50: '#a2bde0',
      60: '#bfd2ec',
      70: '#d6e3f5',
      80: '#e6f0ff',
      90: '#f2f7ff',
      95: '#ffffff',
    },
    linkText: '#ffd166',
    border: '#7fa3cf',
    tooltipBackground: '#ffffff',
    tooltipBorder: '#ffffff',
    tooltipText: '#1e4f8f',
    selection: {
      background: '#ffd166',
      text: '#173f78',
    },
    formsBorderRadius: '0px',
    formsBorderWidth: '1px',
    formsBorder: '#7fa3cf',
    formsBorderHover: '#ffffff',
    formsBorderFocus: '#ffffff',
    formsBorderDisabled: '#3a6ea8',
    formsBorderError: '#ff8a8a',
    formsBackground: '#1a4682',
    formsBackgroundHover: '#1a4682',
    formsBackgroundFocus: '#173f78',
    formsBackgroundDisabled: '#22558f',
    formsBackgroundError: '#3d3f6e',
    formsText: '#ffffff',
    formsTextDisabled: '#7fa3cf',
    formsTextError: '#ffffff',
    formsTextPlaceholder: '#7fa3cf',
    formsError: '#ff8a8a',
    formsShadow: 'none',
  },
  shadows: {
    elevation1: '0 0 0 1px #7fa3cf',
    elevation2: '0 0 0 1px #ffffff, 6px 6px 0 rgba(10, 30, 60, 0.4)',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: '#ffd166',
    width: '2px',
  },
  borders: {
    style: 'dashed',
  },
  // Custom tokens become CSS variables too, so this replaces the plain page
  // background with a drafting grid.
  theme: {
    bodyBackground:
      'linear-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, rgba(255, 255, 255, 0.07) 1px, transparent 1px) 0 0 / 24px 24px, #1e4f8f',
  },
  typography: {
    scale: 0.94,
  },
  button: {
    fontSize: '14px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
  },
});

/**
 * Soft clay. Everything is pressed out of, or into, the same surface.
 */
const clay = createTheme({
  id: 'storybook-clay',
  fonts: {
    base: 'Quicksand',
  },
  colors: {
    base: '#e0e5ec',
    surface: '#e0e5ec',
    baseText: '#4a5568',
    primaryText: '#3d4756',
    primary: '#6c63ff',
    secondary: '#ff6584',
    danger: '#f25f5c',
    warning: '#f7b32b',
    success: '#2ec4b6',
    info: '#4d96ff',
    border: '#cdd4de',
    gray: {
      '05': '#e6eaf0',
      10: '#d9dfe7',
      20: '#cdd4de',
      30: '#b8c0cc',
      40: '#9aa3b2',
      50: '#7a8494',
      60: '#5d6676',
      70: '#4a5568',
      80: '#363e4d',
      90: '#252b36',
      95: '#151920',
    },
    white: '#eef1f5',
    tooltipBackground: '#3d4756',
    tooltipBorder: '#3d4756',
    formsBorderRadius: '14px',
    formsBorderWidth: '0px',
    formsPadding: '12px',
    formsBorder: 'transparent',
    formsBorderHover: 'transparent',
    formsBorderFocus: 'transparent',
    formsBackground: '#e0e5ec',
    formsBackgroundHover: '#e0e5ec',
    formsBackgroundFocus: '#e4e9f0',
    formsText: '#3d4756',
    formsTextPlaceholder: '#9aa3b2',
    formsShadow: 'inset 4px 4px 8px #b8bec7, inset -4px -4px 8px #ffffff',
  },
  shadows: {
    elevation1: '6px 6px 14px #b8bec7, -6px -6px 14px #ffffff',
    elevation2: '12px 12px 28px #b3b9c3, -12px -12px 28px #ffffff',
  },
  borderRadius: {
    s: '12px',
    m: '22px',
  },
  focusRing: {
    color: 'rgba(108, 99, 255, 0.45)',
    width: '3px',
  },
  button: {
    fontSize: '16px',
    fontWeight: 700,
    height: {
      s: '40px',
      m: '52px',
    },
  },
});

/**
 * Black tie. Gold accents, a classic serif and plenty of room to breathe.
 */
const noir = createTheme({
  id: 'storybook-noir',
  fonts: {
    base: 'Jost',
    heading: 'Cormorant Garamond',
  },
  colors: {
    base: '#0b0b0b',
    baseText: '#c9a227',
    surface: '#0e0e0e',
    primaryText: '#ece6d6',
    primary: '#c9a227',
    onPrimary: '#0b0b0b',
    secondary: '#e8e2d0',
    danger: '#d4574a',
    warning: '#d4a017',
    warningTint: '#5c4a12',
    warningLight: '#211b0c',
    success: '#7fae7f',
    successTint: '#2e4a2e',
    successLight: '#131d13',
    info: '#8fa8b8',
    infoTint: '#34444e',
    infoLight: '#141b20',
    white: '#141414',
    gray: {
      '05': '#141414',
      10: '#1b1a17',
      20: '#2a261d',
      30: '#3a3426',
      40: '#80765d',
      50: '#857b62',
      60: '#aba08a',
      70: '#c9c0a9',
      80: '#ddd6c3',
      90: '#ece6d6',
      95: '#f8f4ea',
    },
    linkText: '#d9b54a',
    border: '#2a261d',
    tooltipBackground: '#c9a227',
    tooltipBorder: '#c9a227',
    tooltipText: '#0b0b0b',
    selection: {
      background: '#c9a227',
      text: '#0b0b0b',
    },
    formsBorderRadius: '0px',
    formsBorderWidth: '1px',
    formsPadding: '12px',
    formsBorder: '#3a3426',
    formsBorderHover: '#857b62',
    formsBorderFocus: '#c9a227',
    formsBorderDisabled: '#2a261d',
    formsBorderError: '#d4574a',
    formsBackground: '#121212',
    formsBackgroundHover: '#161616',
    formsBackgroundFocus: '#161616',
    formsBackgroundDisabled: '#101010',
    formsBackgroundError: '#1f1210',
    formsText: '#ece6d6',
    formsTextDisabled: '#5c5440',
    formsTextError: '#f3d6d2',
    formsTextPlaceholder: '#5c5440',
    formsError: '#e0776b',
    formsShadow: 'none',
  },
  spacing: {
    xs: '6px',
    s: '10px',
    m: '20px',
    l: '32px',
    xl: '48px',
    xxl: '96px',
  },
  shadows: {
    elevation1: '0 0 0 1px #2a261d',
    elevation2: '0 0 0 1px #c9a227, 0 30px 60px -30px rgba(201, 162, 39, 0.35)',
  },
  borderRadius: {
    s: '0px',
    m: '0px',
  },
  focusRing: {
    color: 'rgba(201, 162, 39, 0.6)',
    width: '1px',
  },
  typography: {
    scale: 1.05,
  },
  button: {
    fontSize: '13px',
    fontWeight: 500,
    textTransform: 'uppercase',
    letterSpacing: '0.24em',
    height: {
      s: '40px',
      m: '52px',
      l: '60px',
    },
  },
});

/**
 * Sun-baked clay and Mediterranean warmth. Pill shapes everywhere.
 */
const terracotta = createTheme({
  id: 'storybook-terracotta',
  fonts: {
    base: 'DM Sans',
    heading: 'DM Serif Display',
  },
  colors: {
    base: '#c4532d',
    baseText: '#fff4ea',
    surface: '#fbf3e9',
    primaryText: '#3b2418',
    primary: '#c4532d',
    secondary: '#2f6f73',
    danger: '#b3261e',
    warning: '#e9a23b',
    success: '#5f8a3c',
    info: '#2f6f73',
    border: '#efdcc8',
    gray: {
      '05': '#f8ede1',
      10: '#f3e3d3',
      20: '#efdcc8',
      30: '#e0c4a8',
      40: '#c7a283',
      50: '#a07c60',
      60: '#7a5a44',
      70: '#5a4031',
      80: '#3b2418',
      90: '#2a1910',
      95: '#170d08',
    },
    tooltipBackground: '#3b2418',
    tooltipBorder: '#3b2418',
    tooltipText: '#fff4ea',
    selection: {
      background: '#e9a23b',
      text: '#3b2418',
    },
    formsBorderRadius: '999px',
    formsBorderWidth: '2px',
    formsPadding: '12px',
    formsBorder: '#efdcc8',
    formsBorderHover: '#e0c4a8',
    formsBorderFocus: '#c4532d',
    formsBackground: '#fffaf4',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#3b2418',
    formsTextPlaceholder: '#c7a283',
    formsShadow: 'none',
  },
  shadows: {
    elevation1: '0 1px 0 #efdcc8, 0 10px 24px -14px rgba(196, 83, 45, 0.45)',
    elevation2: '0 2px 0 #efdcc8, 0 24px 48px -20px rgba(196, 83, 45, 0.5)',
  },
  borderRadius: {
    s: '14px',
    m: '28px',
  },
  focusRing: {
    color: 'rgba(233, 162, 59, 0.6)',
    width: '3px',
  },
  button: {
    fontSize: '16px',
    fontWeight: 600,
    height: {
      s: '40px',
    },
  },
});

/**
 * Quiet tea house. Soft greens, warm paper and gentle round shapes.
 */
const matcha = createTheme({
  id: 'storybook-matcha',
  fonts: {
    base: 'Zen Maru Gothic',
  },
  colors: {
    base: '#3d5a3a',
    baseText: '#f6f5ee',
    surface: '#f6f5ee',
    primaryText: '#2f3a2c',
    primary: '#5b7f3a',
    secondary: '#d98c8c',
    danger: '#c0504d',
    warning: '#d9a441',
    success: '#5b7f3a',
    info: '#5f8a8b',
    border: '#e3e1d3',
    gray: {
      '05': '#f1efe5',
      10: '#e9e7da',
      20: '#e3e1d3',
      30: '#cfccb8',
      40: '#aeab94',
      50: '#8a8872',
      60: '#666553',
      70: '#4b4b3d',
      80: '#33352a',
      90: '#22241c',
      95: '#14150f',
    },
    tooltipBackground: '#3d5a3a',
    tooltipBorder: '#3d5a3a',
    tooltipText: '#f6f5ee',
    selection: {
      background: '#cfe0b4',
      text: '#2f3a2c',
    },
    formsBorderRadius: '10px',
    formsBorderWidth: '1px',
    formsPadding: '10px',
    formsBorder: '#dcd9c6',
    formsBorderHover: '#aeab94',
    formsBorderFocus: '#5b7f3a',
    formsBackground: '#fbfaf5',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#2f3a2c',
    formsTextPlaceholder: '#aeab94',
    formsShadow: 'none',
  },
  spacing: {
    m: '18px',
    l: '28px',
    xl: '40px',
  },
  shadows: {
    elevation1: '0 0 0 1px #e3e1d3, 0 2px 6px rgba(61, 90, 58, 0.06)',
    elevation2: '0 0 0 1px #e3e1d3, 0 16px 32px -16px rgba(61, 90, 58, 0.3)',
  },
  borderRadius: {
    s: '10px',
    m: '16px',
  },
  focusRing: {
    color: 'rgba(91, 127, 58, 0.35)',
    width: '3px',
  },
  button: {
    fontSize: '16px',
    fontWeight: 500,
    letterSpacing: '0.04em',
  },
});

/**
 * Bold ink, flat colors and big shouty headings. POW!
 */
const comic = createTheme({
  id: 'storybook-comic',
  fonts: {
    base: 'Comic Neue',
    heading: 'Bangers',
  },
  colors: {
    base: '#ff3b30',
    baseText: '#ffffff',
    surface: '#fffbe8',
    primaryText: '#111111',
    primary: '#1e63ff',
    secondary: '#ffcc00',
    danger: '#ff3b30',
    warning: '#ffcc00',
    success: '#21b04b',
    info: '#1e63ff',
    border: '#111111',
    tooltipBackground: '#ffcc00',
    tooltipBorder: '#111111',
    tooltipText: '#111111',
    selection: {
      background: '#ffcc00',
      text: '#111111',
    },
    formsBorderRadius: '10px',
    formsBorderWidth: '3px',
    formsPadding: '10px',
    formsBorder: '#111111',
    formsBorderHover: '#111111',
    formsBorderFocus: '#1e63ff',
    formsBackground: '#ffffff',
    formsBackgroundHover: '#ffffff',
    formsBackgroundFocus: '#ffffff',
    formsText: '#111111',
    formsTextPlaceholder: '#8a8a8a',
    formsShadow: '3px 3px 0 #111111',
  },
  shadows: {
    elevation1: '0 0 0 3px #111111, 5px 5px 0 3px #111111',
    elevation2: '0 0 0 3px #111111, 9px 9px 0 3px #111111',
  },
  borderRadius: {
    s: '8px',
    m: '14px',
  },
  focusRing: {
    color: '#ffcc00',
    width: '4px',
  },
  borders: {
    width: '3px',
  },
  typography: {
    scale: 1.06,
  },
  button: {
    fontSize: '18px',
    fontWeight: 700,
    height: {
      s: '40px',
    },
  },
});

export const themes = {
  default: createTheme({}),
  'tron-legacy': tronLegacy,
  brutalist,
  editorial,
  bubblegum,
  terminal,
  enterprise,
  aurora,
  synthwave,
  fjord,
  'retro-os': retroOs,
  blueprint,
  clay,
  noir,
  terracotta,
  matcha,
  comic,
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

export type ThemeKey = keyof typeof themes;

/**
 * Themes that are already dark. They are used as their own dark theme, so dark
 * mode does not turn them light.
 */
export const darkThemeKeys = new Set<ThemeKey>([
  'tron-legacy',
  'terminal',
  'synthwave',
  'blueprint',
  'noir',
]);

/**
 * Short taglines for the theme gallery on the front page. Themes without a
 * tagline are only listed in the theme select.
 */
export const themeTaglines: Partial<Record<ThemeKey, string>> = {
  default: 'Clean and simple. The out-of-the-box look.',
  'tron-legacy': 'Cyan light trails on the grid.',
  brutalist: 'Thick lines, hard shadows, no apologies.',
  editorial: 'Warm paper and a classic serif.',
  bubblegum: 'Round, pink and very bouncy.',
  terminal: 'Green phosphor on black.',
  enterprise: 'Dense, square and all business.',
  aurora: 'Northern lights in oklch.',
  synthwave: 'Neon pink nights, straight from 1984.',
  fjord: 'Nordic blues and fresh snow.',
  'retro-os': 'Teal desktop and grey bevels.',
  blueprint: 'White ink on a drafting grid.',
  clay: 'Soft shapes pressed out of clay.',
  noir: 'Black tie with gold details.',
  terracotta: 'Sun-baked clay and pill shapes.',
  matcha: 'Quiet greens from the tea house.',
  comic: 'Bold ink and big headings. POW!',
};
