import { type ThemeDefinition } from './theme';

/**
 * The look of a native app on a phone: all the theme tokens except the
 * colors. Pass it to `createTheme` with your own colors:
 * `createTheme({ ...nativeLook, colors })`. It works for a light and a dark
 * theme. Cards have the color `surface`, on pages with the color `base`, so
 * give those two different colors.
 */
export const nativeLook = {
  fonts: { base: 'system-ui' },
  borderRadius: { s: '10px', m: '20px' },
  // Only level 2 has an edge. What has level 1 has a border of its own.
  shadows: {
    elevation1: '0 1px 2px #10162708, 0 4px 14px #10162704',
    elevation2:
      '0 0 0 1px color-mix(in srgb, var(--colors-primary-text, currentColor) 6%, transparent), 0 1px 3px #080c1920, 0 7px 26px #080c191f',
  },
  button: {
    fontSize: '16px',
    letterSpacing: '-0.015em',
    height: { s: '34px', m: '46px', l: '52px' },
    textDecoration: 'none',
    pressedScale: 0.96,
    containedShadow: 'inset 0 1px 0 #ffffff26, 0 1px 2px #00000012',
    containedActiveShadow: 'inset 0 1px 2px #0000001a',
  },
  fields: { padding: '11px', radius: '14px', shadow: 'none' },
  segmentedControl: {
    // On the page and not on a card, so a tint of what is behind it. A weak
    // one, as the counts with an intent must be readable on it.
    background:
      'color-mix(in srgb, var(--colors-primary-text) 4%, transparent)',
    shadow: 'none',
    radius: '15px',
    height: { s: '44px' },
    fontSize: { s: '13px', m: '15px' },
    letterSpacing: '-0.01em',
    paddingInline: '7px',
    // The space follows the labels, so a count has room beside its label.
    flex: 'auto',
    checked: {
      // Some white over the surface: nothing on white, and a lighter segment
      // on a dark surface. Not #fff, which automatic dark mode makes dark.
      background:
        'color-mix(in srgb, hwb(0 100% 0%) 14%, var(--colors-surface))',
      fontWeight: 600,
      shadow: '0 1px 3px #16192b1f, 0 1px 1px #16192b0f',
    },
    count: {
      background: 'transparent',
      fontSize: '12px',
      fontWeight: 500,
      padding: '0',
      minWidth: '0',
    },
  },
  sheet: { appearance: 'native' },
  listGroup: { appearance: 'grouped', radius: '20px' },
  actionSheet: { appearance: 'list' },
  // It is over a list, and has the same corners, text and pressed color. The
  // menu has a border, so the shadow has no edge like level 2.
  dropdownMenu: {
    radius: '20px',
    shadow: '0 1px 3px #080c1920, 0 7px 26px #080c191f',
    item: {
      padding: '12px 16px',
      fontSize: '1em',
      // The gray is too weak to show focus by itself. The theme makes the
      // ring and the danger text readable on the surface, but the gray takes
      // some of the contrast. Some of the text color gives it back.
      focusShadow:
        'inset 0 0 0 var(--focus-ring-width) color-mix(in srgb, var(--focus-ring-color) 75%, var(--colors-primary-text))',
      active: {
        background:
          'color-mix(in srgb, var(--colors-primary-text) 7%, var(--colors-surface))',
        fontWeight: 400,
        dangerText:
          'color-mix(in srgb, var(--colors-danger-text) 70%, var(--colors-primary-text))',
      },
    },
  },
  mobilePage: { background: 'var(--colors-base)' },
  theme: { bodyBackground: 'var(--colors-base)' },
} satisfies ThemeDefinition;
