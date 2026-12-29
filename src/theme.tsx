import {
  type Dispatch,
  type SetStateAction,
  createContext,
  type ReactNode,
  useState,
  useMemo,
  useEffect,
  useInsertionEffect,
  useRef,
  use,
} from 'react';

import { useClientOnly } from './ClientOnly';
import { adjustColor, parseHexColor } from './color';
import { ListGroupAppearanceContext } from './listGroupAppearance';
import { breakpointsCss } from './responsiveCss';
import { ThemeScopeContext } from './themeScopeContext';
import { getThemeVariables } from './themeVariables';
import { watchTouchDrags } from './touchDrag';
import { useMedia } from './useMedia';
import { useStorageState } from './useStorageState';
import {
  type CSSPropertyAccessorProxy,
  createNamedContext,
  cssProxy,
} from './utils';

const createMediaQuery = (n: string) => `screen and (min-width: ${n})`;

type ThemeTokenPrimitive = string | number | boolean;

interface ThemeScale {
  [key: string]: string | number;
}

export interface ThemeTokenGroup {
  [key: string]: ThemeTokenPrimitive | ThemeTokenGroup | undefined;
}

interface FieldTokens {
  /** Default: `10px`. */
  padding?: string;
  /** Default: `10px`. */
  radius?: string;
  /** A CSS `box-shadow`. Default: a small shadow. */
  shadow?: string;
}

interface MobilePageTokens {
  /**
   * The color of a `MobilePage` and its bars, of what shows around a view
   * in `MobileNavigationStack`, and of the page itself, which Safari shows
   * behind the notch. Default: `colors.surface`.
   */
  background?: string;
}

interface DropdownMenuTokens {
  /** The corners of the menu. Default: `4px`. */
  radius?: string;
  /**
   * A CSS `box-shadow`. The menu also has a border. Default:
   * `shadows.elevation1`.
   */
  shadow?: string;
  /** The rows. On touch screens they are at least 44px high. */
  item?: {
    /** Default: `12px`. */
    padding?: string;
    /** Default: `90%` of the text around. */
    fontSize?: string;
    /**
     * A CSS `box-shadow` for the row that has focus from the keyboard, like
     * a ring. Default: none.
     */
    focusShadow?: string;
    /** The row that is pressed, has focus or is under the mouse. */
    active?: {
      /** Default: `colors.gray[10]`. */
      background?: string;
      /** Default: `600`. */
      fontWeight?: string | number;
      /** The text of an action with `danger`. Default: `colors.dangerText`. */
      dangerText?: string;
    };
  };
}

// An app can have tokens of its own under a name from before it had a
// meaning here. They can be anything, also an interface or one value.
// oxlint-disable-next-line typescript/no-empty-object-type -- `{}` is any value here
type OwnTokens = {} | null;

// Tokens in a form this file does not know. An app can put anything there, so
// check the type of a value before you use it.
// oxlint-disable-next-line typescript/no-explicit-any -- tokens in tokens would need a cast at each step
type LooseTokens = Record<string, any>;

export interface ThemeColorScale {
  '05'?: string;
  10?: string;
  20?: string;
  30?: string;
  40?: string;
  50?: string;
  60?: string;
  70?: string;
  80?: string;
  90?: string;
  95?: string;
  [key: string]: string | undefined;
}

export interface ThemeColorsDefinition {
  primary?: string;
  secondary?: string;
  danger?: string;
  warning?: string;
  success?: string;
  info?: string;
  base?: string;
  surface?: string;
  gray?: ThemeColorScale;
  red?: ThemeColorScale;
  selection?: {
    background?: string;
    text?: string;
  };
  [key: string]: string | ThemeColorScale | ThemeTokenGroup | undefined;
}

export interface SegmentedControlTokens {
  /** The track behind the segments. Default: a gray tint of the surface. */
  background?: string;
  /** The `box-shadow` of the track. Default: `colors.formsShadow`. */
  shadow?: string;
  /**
   * The corners of the track. Segments get this less `inset`, so the
   * corners follow each other. Default: a pill.
   */
  radius?: string;
  /** The space around and between segments. Default: `3px`. */
  inset?: string;
  /**
   * The height of the control, also smaller than the default. On touch
   * screens taps still get 44px. Default: as tall as an `Input`.
   */
  height?: { s?: string; m?: string };
  /**
   * The line height follows it. Default: `14px` for `s`, and the size of
   * the text around for `m`.
   */
  fontSize?: { s?: string; m?: string };
  /** Default: `500`. */
  fontWeight?: string | number;
  letterSpacing?: string;
  /** The space on the left and right of a label. Default: `spacing.s`. */
  paddingInline?: string;
  /**
   * How segments share the row with `fullWidth`, as CSS `flex`. Default:
   * `1 1 0`, the same width. `auto` sizes them by their labels.
   */
  flex?: string;
  /** The text of segments that are not chosen. Default: `primaryText`. */
  text?: string;
  /** The chosen segment. */
  checked?: {
    /** Default: `colors.surface`. */
    background?: string;
    /** Default: `colors.primaryText`. */
    text?: string;
    /** Default: `shadows.elevation1`. */
    shadow?: string;
    /** Default: the `fontWeight` of the other segments. */
    fontWeight?: string | number;
  };
  /** The count after a label. */
  count?: {
    /**
     * Default: a tint of the text color, or of the intent on a segment
     * with `intent`. `transparent` shows the number only. A count with an
     * intent keeps the intent's text color (`colors.warningText` and so
     * on), which is made readable on the surface: check it on your own
     * background, and set that color in the theme when it is not.
     */
    background?: string;
    /** Default: the text color of the segment. */
    text?: string;
    /** Default: `0.8em`. A `%` or `em` counts from the segment's text. */
    fontSize?: string;
    /** Default: `600`. */
    fontWeight?: string | number;
    /** Default: `0 0.45em`. */
    padding?: string;
    /** Default: `1.75em`. */
    minWidth?: string;
  };
}

export interface ThemeDefinition {
  id?: string;
  colors?: ThemeColorsDefinition;
  spacing?: ThemeScale;
  fonts?: { [key: string]: string };
  borderRadius?: ThemeScale;
  shadows?: ThemeScale;
  focusRing?: {
    color?: string;
    width?: string;
  };
  cursor?: {
    pointer?: string;
  };
  borders?: {
    width?: string;
    style?: string;
  };
  typography?: {
    /**
     * Multiplier for text sizes, e.g. `0.875` for a denser UI. Applies to
     * body text, `dmk-text-*` classes and component text such as titles,
     * badges, tooltips, sidebar labels and form fields. Icon sizes do not
     * scale, and button text uses `button.fontSize`.
     *
     * On touch screens form field text is never smaller than 16px, as iOS
     * zooms in on such fields on focus.
     */
    scale?: number;
  };
  button?: {
    fontSize?: string;
    fontWeight?: string | number;
    textTransform?: string;
    letterSpacing?: string;
    /** CSS box shadows for filled buttons at rest and while pressed. */
    containedShadow?: string;
    containedActiveShadow?: string;
    height?: {
      s?: string;
      m?: string;
      l?: string;
    };
    /** The line under a `text` button. Default: `underline`. */
    textDecoration?: string;
    /** How small a button gets while it is pressed. Default: `0.98`. */
    pressedScale?: number;
  };
  /**
   * The shape of form fields. Buttons have the same `radius`. The same as
   * `formsPadding`, `formsBorderRadius` and `formsShadow` in `colors`, which
   * win when both are set.
   */
  fields?: FieldTokens | OwnTokens;
  mobilePage?: MobilePageTokens | OwnTokens;
  /**
   * The look of a `DropdownMenu`, and of the menu of a `ListGroupItem` with
   * `actions`.
   */
  dropdownMenu?: DropdownMenuTokens | OwnTokens;
  actionSheet?: {
    /**
     * The look of `useActionSheet`. `list` is the default. `grouped` is the
     * iOS look: centered rows in cards, a separate Cancel card on phones,
     * and a popover next to the button on larger screens.
     */
    appearance?: 'list' | 'grouped';
  };
  sheet?: {
    /**
     * The look of a bottom sheet: `Modal`, `Dialog`, `useConfirm`,
     * `usePrompt` and the `list` look of `useActionSheet`. `default` is
     * the default. `native` is like in an iOS app: round corners at the top,
     * a title to the left and a close button on a soft circle. A modal in the
     * middle of a larger screen gets round corners too.
     */
    appearance?: 'default' | 'native';
  };
  listGroup?: {
    /**
     * The look of `ListGroup`. `grouped` is the iOS look: rows in a card with
     * round corners and a soft shadow. `default` is the default.
     */
    appearance?: 'default' | 'grouped';
    /** The corners of the card in the grouped look. Default: `20px`. */
    radius?: string;
  };
  /**
   * The look of `SegmentedControl`. Every token is a CSS value, and each
   * one that is not set keeps the default look.
   */
  segmentedControl?: SegmentedControlTokens;
  zIndex?: number[];
  /**
   * Media queries for phone, tablet and desktop. The CSS for responsive
   * props is global, so give nested ThemeProviders the same breakpoints.
   */
  breakpoints?: string[];
  [key: string]: unknown;
}

type ThemeOptionKey =
  | 'id'
  | 'colors'
  | 'spacing'
  | 'fonts'
  | 'borderRadius'
  | 'shadows'
  | 'focusRing'
  | 'cursor'
  | 'borders'
  | 'typography'
  | 'button'
  | 'segmentedControl'
  | 'zIndex'
  | 'breakpoints';

type DefinitionValue<
  Definition,
  Key extends PropertyKey,
> = Key extends keyof Definition
  ? NonNullable<Definition[Key]>
  : // oxlint-disable-next-line typescript/no-empty-object-type -- a group with no tokens
    {};

// The type of what `withZeroUnitKeys` gives back: `0` and `'0'` become
// `'0px'` in the given keys.
type WithZeroUnit<Group, Keys extends PropertyKey = keyof Group> = {
  [Key in keyof Group]: Key extends Keys ? ZeroUnit<Group[Key]> : Group[Key];
};
// What `normalizeSegmentedControl` gives back: a zero in `inset`, `radius`
// and `height` gets a unit, and a count font size in `%` becomes `em`.
type SegmentedControlValue<Tokens> = {
  [Key in keyof Tokens]: Key extends 'inset' | 'radius'
    ? ZeroUnit<Tokens[Key]>
    : Key extends 'height'
      ? WithZeroUnit<NonNullable<Tokens[Key]>>
      : Key extends 'count'
        ? {
            [
              CountKey in keyof NonNullable<Tokens[Key]>
            ]: CountKey extends 'fontSize'
              ? PercentAsEm<NonNullable<Tokens[Key]>[CountKey]>
              : NonNullable<Tokens[Key]>[CountKey];
          }
        : Tokens[Key];
};
type PercentAsEm<Value> = Value extends `${string}%` ? string : Value;
// A number that can be 0, like `number`, can also come back as '0px'.
type ZeroUnit<Value> = Value extends 0 | '0'
  ? '0px'
  : Value extends number
    ? 0 extends Value
      ? Value | '0px'
      : Value
    : Value;

export type FullThemeDefinition<
  Definition extends ThemeDefinition = ThemeDefinition,
> = ReturnType<typeof _createTheme<Definition>>;

// Same font stack as `body` in global.scss
const systemFonts =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif";

const defaultBreakpoints = [
  createMediaQuery('0px'),
  createMediaQuery('600px'),
  createMediaQuery('1200px'),
];

type RGBA = readonly [number, number, number, number];

// Match quoted strings and unquoted URLs in one piece. Neither is a color,
// even when a filename or an SVG fragment looks like one.
const cssLiteral =
  /"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|url\((?:[^()"'\\]|\\[\s\S])*\)/;
const cssColor = /#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|color)\([^()]*\)/;
const cssColorPattern = new RegExp(
  `${cssLiteral.source}|${cssColor.source}`,
  'gi',
);
// A whole CSS identifier, also with other letters than a-z and escapes, so
// a name like --white or --blåwhite never matches white. A hex escape
// takes up to six digits and one space after them, like `\31 `.
const cssIdentifier = /(?:[\w-]|[^\0-\x7f]|\\[\da-f]{1,6}\s?|\\[\s\S])+/;
const wholeIdentifier = new RegExp(`^${cssIdentifier.source}$`);
const heroColorPattern = new RegExp(
  `${cssColorPattern.source}|${cssIdentifier.source}`,
  'gi',
);

// Replaces the colors in a value. With `names`, also color names, like
// `white` in `color-mix(in srgb, navy, white 8%)`. Keywords like `in` and
// `to` are no color, a function like `tan()` is no color, and
// `transparent` mixes the same in a dark theme.
function replaceColors(
  value: string,
  replace: (color: string) => string,
  names = /\b(?:color-mix|[\w-]*gradient)\(/i.test(value),
) {
  return value.replace(
    names ? heroColorPattern : cssColorPattern,
    (token: string, offset: number) => {
      if (!wholeIdentifier.test(token)) {
        return replace(token);
      }
      const isName =
        value[offset + token.length] !== '(' &&
        token.toLowerCase() !== 'transparent' &&
        namedColor(token) != null;
      return isName ? replace(token) : token;
    },
  );
}

// The lightness that white gets in dark mode (`#121212`). A pure black
// surface makes cards and fields look like holes. Flipped colors darker
// than `liftedUpTo` are squeezed into the range from the darkest to it, so
// light tints stay apart, and mid tones and text keep their contrast.
const darkestFlippedLightness = 7;
const liftedUpTo = 20;

/** A saturated color that is not a light tint. */
function isAccent(rgba: RGBA) {
  const [, s, l] = RGBAToHSLA(...rgba);
  return s >= 35 && l <= 75;
}

/**
 * Flips the lightness of a color. With `keepLightAccents`, saturated colors
 * (except light tints) never get darker, and get lighter until they are
 * readable on a dark surface. White turns dark gray, not black.
 */
function invertColor(rgba: RGBA, keepLightAccents = true) {
  const [h, s, l, a] = RGBAToHSLA(...rgba);
  if (!keepLightAccents || !isAccent(rgba)) {
    const flipped =
      100 - l >= liftedUpTo
        ? 100 - l
        : darkestFlippedLightness +
          ((100 - l) * (liftedUpTo - darkestFlippedLightness)) / liftedUpTo;
    return RGBAArrayToHex([...HSLToRGB(h, s * 0.9, flipped), a]);
  }

  let lightness = Math.max(l, 100 - l);
  let rgb = HSLToRGB(h, s * 0.9, lightness);

  while (relativeLuminance(rgb) < 0.175 && lightness < 85) {
    lightness += 1;
    rgb = HSLToRGB(h, s * 0.9, lightness);
  }
  return RGBAArrayToHex([...rgb, a]);
}

// Shadows and backgrounds keep dark colors and turn light ones dark.
// Saturated colors like gold can still be too bright behind Hero text.
function darkenLayerColor(token: string, textColors?: readonly string[]) {
  const rgba = parseCssColor(token);
  if (rgba == null) {
    return token;
  }
  const dark = RGBAToHSLA(...rgba)[2] > 50 ? invertColor(rgba, false) : token;
  // Contrast is symmetric for opaque colors. A translucent layer can
  // show an image underneath, so its final color is unknown.
  return textColors && rgba[3] === 1 ? readableOn(dark, textColors) : dark;
}

// With `namesInside`, also color names inside a longer value, like in
// `0 0 3px white` or `var(--hover, white)`.
function convertDarkModeValue(
  value: string,
  colorNames: boolean,
  namesInside?: true,
) {
  // A plain word outside the palette can be a font, id or custom token.
  if (!colorNames && /^\s*[a-z]+\s*$/i.test(value)) {
    return value;
  }
  const rgba = parseCssColor(value);
  if (rgba != null) {
    return invertColor(rgba);
  }

  if (value.startsWith('color-mix(')) {
    return replaceColors(value, (color) => {
      const inner = parseCssColor(color);
      return inner == null ? color : invertColor(inner);
    });
  }

  return replaceColors(value, (color) => darkenLayerColor(color), namesInside);
}

/**
 * Converts the colors in `dropdownMenu`, on the final dark `colors`. Only its
 * own tokens: an app can have words of its own in this group, like a variant
 * with the name of a color.
 */
function darkenMenu(
  light: { tokens: LooseTokens },
  dark: { tokens: LooseTokens },
  surface: string,
) {
  const { dropdownMenu: menu } = light.tokens;
  const { dropdownMenu: darkMenu, colors } = dark.tokens;
  const surfaceRgba = parseCssColor(surface);
  const convert = (value: string) => convertDarkModeValue(value, true, true);

  if (typeof menu?.shadow === 'string') {
    darkMenu.shadow = convert(menu.shadow);
  }

  // The background is under text, so a strong color gets dark too. In a
  // `color-mix()` it is most often a weak tint, and must stay bright. A
  // see-through color is a tint too, and black must turn white to be seen,
  // but not so white that it hides the text.
  const active = menu?.item?.active;
  const darkActive = darkMenu?.item?.active;
  if (typeof active?.background === 'string') {
    const texts = [colors.primaryText, colors.dangerText].filter(isString);
    const darkenRow = (color: string) => {
      const rgba = parseCssColor(color);
      if (rgba == null || rgba[3] === 1) {
        return darkenLayerColor(color, texts);
      }
      const tint = invertColor(rgba);
      const seen = visibleFieldColors(surfaceRgba, [tint]);
      return readableOn(colors.primaryText, seen) === colors.primaryText
        ? tint
        : darkenLayerColor(color);
    };
    darkActive.background = active.background.startsWith('color-mix(')
      ? convert(active.background)
      : replaceColors(active.background, darkenRow, true);
  }

  // The row as it is seen. A see-through one shows the surface.
  const row = darkActive?.background ?? colors.gray?.[10];
  const behind = [surface, ...visibleFieldColors(surfaceRgba, [row])];
  const dangerText =
    typeof active?.dangerText === 'string'
      ? convert(active.dangerText)
      : active?.background && colors.dangerText;
  if (typeof dangerText === 'string') {
    darkActive.dangerText = replaceColors(dangerText, (color) =>
      readableOn(color, behind),
    );
  }

  // The ring must be seen, so it does not stay dark like a shadow. It needs
  // 3:1, and gets more, as a row with `var()` can not be measured. What is
  // see-through is a soft shadow around the ring.
  if (typeof menu?.item?.focusShadow === 'string') {
    darkMenu.item.focusShadow = replaceColors(
      menu.item.focusShadow,
      (color) =>
        parseCssColor(color)?.[3] === 1
          ? readableOn(color, behind)
          : darkenLayerColor(color),
      true,
    );
  }
}

const isString = (value: unknown) => typeof value === 'string';

type ThemeWithOptionalSelection<T extends Theme = Theme> = Omit<T, 'tokens'> & {
  tokens: Omit<T['tokens'], 'colors'> & {
    colors: Omit<T['tokens']['colors'], 'selection'> & {
      selection?: Partial<T['tokens']['colors']['selection']>;
    };
  };
};

/**
 * Takes a light theme and automatically darkens it. A theme that is dark
 * already (see `isDarkTheme`) is returned as it is.
 */
export function convertToDarkTheme<Definition extends ThemeDefinition>(
  theme: FullThemeDefinition<Definition>,
): FullThemeDefinition<Definition>;
export function convertToDarkTheme(theme: ThemeWithOptionalSelection): Theme;
export function convertToDarkTheme(theme: ThemeWithOptionalSelection): Theme {
  if (isDarkTheme(theme as Pick<Theme, 'tokens'>)) {
    return theme as Theme;
  }
  const convert = (colorNames: boolean) => (key: string, value: unknown) =>
    typeof value === 'string' ? convertDarkModeValue(value, colorNames) : value;
  const darkTheme: Theme = JSON.parse(JSON.stringify(theme), convert(false));
  darkTheme.tokens.colors = JSON.parse(
    JSON.stringify(theme.tokens.colors),
    convert(true),
  );
  // The SegmentedControl tokens are colors too, or words like `auto` and
  // `none` that are no color names.
  const segmentedControl = (theme.tokens as { segmentedControl?: unknown })
    .segmentedControl;
  if (segmentedControl != null) {
    (darkTheme.tokens as { segmentedControl?: unknown }).segmentedControl =
      JSON.parse(JSON.stringify(segmentedControl), convert(true));
  }
  const colors: LooseTokens = darkTheme.tokens.colors;
  const lightColors: LooseTokens = theme.tokens.colors;
  darkenNeutrals(colors, lightColors);
  liftFieldsOffSurface(colors, lightColors);

  // The surfaces to measure other colors on. One that can not be read,
  // like `transparent`, keeps those colors as they are.
  const lightSurface = surfaceToMeasure(lightColors.surface);
  const surface = surfaceToMeasure(colors.surface);
  const surfaceRgba = parseCssColor(surface);

  // The placeholder was flipped for a black field. White fields now turn
  // dark gray, so it is made readable on the final field colors, as they
  // are seen: a see-through field shows the surface.
  if (typeof colors.formsTextPlaceholder === 'string') {
    colors.formsTextPlaceholder = readableOn(
      colors.formsTextPlaceholder,
      visibleFieldColors(surfaceRgba, [
        colors.formsBackground,
        colors.formsBackgroundHover,
        colors.formsBackgroundFocus,
      ]),
    );
  }
  const isDark = (color: unknown) => {
    const rgba = parseCssColor(String(color));
    return rgba != null && relativeLuminance(rgba) < 0.179;
  };

  const needsContrastText = (text: unknown, background: unknown) => {
    const textRgba = parseCssColor(String(text));
    const visibleBackground = visibleOverSurface(background, surfaceRgba);
    if (textRgba == null || visibleBackground == null) {
      return false;
    }
    const visibleText =
      textRgba[3] < 1 ? blendColorOver(textRgba, visibleBackground) : textRgba;
    return contrastRatio(visibleText, visibleBackground) < 4.5;
  };

  // A dark tooltip and a dark header (`base`) already work in dark mode,
  // unless their text loses contrast over the converted dark surface (for
  // example when the background is translucent).
  if (isDark(lightColors.tooltipBackground)) {
    for (const key of ['tooltipBackground', 'tooltipBorder', 'tooltipText']) {
      colors[key] = lightColors[key];
    }
    if (
      typeof colors.tooltipText === 'string' &&
      needsContrastText(colors.tooltipText, colors.tooltipBackground)
    ) {
      colors.tooltipText = contrastTextColor(
        colors.tooltipBackground,
        '#111827',
        '#f9fafb',
        colors.tooltipText,
        surface,
      );
    }
  } else if (
    typeof colors.tooltipText === 'string' &&
    needsContrastText(colors.tooltipText, colors.tooltipBackground)
  ) {
    // A bright tooltip, like yellow, stays bright, while its dark text is
    // made light. Then the text is picked again.
    colors.tooltipText = contrastTextColor(
      colors.tooltipBackground,
      '#111827',
      '#f9fafb',
      '#111827',
      surface,
    );
  }
  if (isDark(lightColors.base)) {
    colors.base = lightColors.base;
    colors.baseText = needsContrastText(lightColors.baseText, colors.base)
      ? contrastTextColor(
          colors.base,
          '#1f2937',
          '#f9fafb',
          lightColors.baseText,
          surface,
        )
      : lightColors.baseText;
  } else {
    colors.baseText = contrastTextColor(
      colors.base,
      '#1f2937',
      '#f9fafb',
      colors.baseText,
      surface,
    );
  }

  // Outlined and text buttons show the primary color as text. Flipped
  // accents are made readable on black, so on the lighter dark surface
  // they may need to get lighter.
  if (typeof colors.primary === 'string') {
    colors.primary = contrastOnSurface(colors.primary, surface, 4.5);
  }

  // Text on a colored background, such as `onPrimary`, is picked again for
  // the new background instead of being flipped with it.
  for (const key of Object.keys(colors)) {
    const background = key.match(/^on([A-Z])(.*)$/);
    if (background == null) {
      continue;
    }
    const backgroundColor = colors[background[1].toLowerCase() + background[2]];
    if (typeof backgroundColor === 'string') {
      colors[key] = contrastTextColor(
        backgroundColor,
        '#111827',
        '#fff',
        colors[key],
        surface,
      );
    }
  }

  // The hover and pressed colors of the primary color are flipped on their
  // own. Outlined buttons show them as text on the surface, and contained
  // buttons show `onPrimary` on them, so both are made readable. The second
  // step only makes the color lighter. That keeps the first, as a primary
  // with 4.5:1 on a dark surface always gets dark `onPrimary` text. The
  // test of every Storybook theme in themes.spec.ts checks both.
  for (const key of ['primaryDark', 'primaryLight']) {
    if (typeof colors[key] !== 'string') {
      continue;
    }
    const underText =
      typeof colors.onPrimary === 'string'
        ? readableOn(colors[key], [colors.onPrimary])
        : colors[key];
    colors[key] = contrastOnSurface(underText, surface, 4.5);
  }

  // Same for the status text colors, but a color set by the theme is only
  // adjusted.
  for (const name of ['danger', 'warning', 'success', 'info']) {
    const key = `${name}Text`;
    if (typeof colors[key] !== 'string') {
      continue;
    }
    const isDerived =
      lightColors[key] === statusTextColor(lightColors[name], lightSurface);
    colors[key] = statusTextColor(
      isDerived ? colors[name] : colors[key],
      surface,
      colors[name],
    );
  }
  const selectionBackground =
    typeof colors.selection?.background === 'string'
      ? colors.selection.background
      : colors.primary;
  if (typeof selectionBackground === 'string') {
    colors.selection = {
      ...colors.selection,
      background: selectionBackground,
      text: selectionTextColor(
        selectionBackground,
        surface,
        colors.selection?.text,
      ),
    };
  }
  if (typeof colors.linkText === 'string') {
    colors.linkText = contrastOnSurface(colors.linkText, surface, 4.5);
  }
  // Picked again from the dark primary color. A color set by the theme is
  // only made readable.
  if (typeof colors.activeText === 'string') {
    const isDerived =
      lightColors.activeText ===
      activeTextColor(lightColors.primary, lightColors.gray, lightSurface);
    colors.activeText = activeTextColor(
      isDerived ? colors.primary : colors.activeText,
      colors.gray,
      surface,
    );
  }
  // Muted text, like on a cream surface that turns dark brown.
  if (colors.gray != null && typeof colors.gray === 'object') {
    keepReadable(colors.gray, surface);
  }
  // Convert the original Hero background as a surface, including solid
  // colors that the first pass treated as accents. Use the final grays.
  const original = (theme.tokens as Record<string, unknown>).theme as
    | ThemeTokenGroup
    | undefined;
  const decorations = (darkTheme.tokens as Record<string, unknown>).theme as
    | ThemeTokenGroup
    | undefined;
  if (decorations && typeof original?.heroBackground === 'string') {
    const textColors = [colors.primaryText, colors.gray?.[60]].filter(
      (color) => typeof color === 'string',
    );
    decorations.heroBackground = replaceColors(
      original.heroBackground,
      (color) => darkenLayerColor(color, textColors),
      true,
    );
  }
  const focusRing = darkTheme.tokens.focusRing;
  if (focusRing != null && typeof focusRing.color === 'string') {
    focusRing.color = contrastOnSurface(focusRing.color, surface, 3);
  }
  darkenMenu(theme, darkTheme, surface);

  return darkTheme;
}

// Lines and backgrounds that `createTheme` takes from the gray scale.
const grayTokens = [
  'border',
  'formsBorder',
  'formsBorderHover',
  'formsBorderDisabled',
  'formsBackgroundDisabled',
];

// The gray steps that are backgrounds under the primary text, like a Badge.
// The steps after them are lines and text.
const grayBackgrounds = ['05', '10', '20', '30'];

/** Makes a color darker, and keeps its hue, until `isDarkEnough`. */
function darkenUntil(rgba: RGBA, isDarkEnough: (rgba: RGBA) => boolean) {
  const [h, s, l, a] = RGBAToHSLA(...rgba);
  let lightness = l;
  let result = rgba;

  while (!isDarkEnough(result) && lightness > 0) {
    lightness = Math.max(lightness - 1, 0);
    const [r, g, b] = HSLToRGB(h, s, lightness).map(Math.round);
    result = [r, g, b, a];
  }
  return result;
}

/**
 * Flips the lightness of a strong color. Yellow and green look brighter
 * than gray with the same lightness, so they get darker than that.
 */
function darkNeutral(rgba: RGBA) {
  const [h, s, l, a] = RGBAToHSLA(...rgba);
  const limit = relativeLuminance(HSLToRGB(0, 0, 100 - l));
  const [r, g, b] = HSLToRGB(h, s * 0.9, 100 - l);
  return darkenUntil(
    [r, g, b, a],
    (color) => relativeLuminance(color) <= limit,
  );
}

/**
 * The surface and the gray scale are no accents, also when they have a
 * strong color, like a yellow page or sand grays. As accents they stay
 * bright, under text that turns light. A color in the middle is still in the
 * middle when it is flipped, so it gets darker too.
 */
function darkenNeutrals(colors: LooseTokens, lightColors: LooseTokens) {
  const lightSurface = parseSurfaceColor(String(lightColors.surface));
  if (lightSurface != null) {
    const flipped = isAccent(lightSurface)
      ? darkNeutral(lightSurface)
      : parseCssColor(colors.surface)!;
    colors.surface = RGBAArrayToHex(
      darkenUntil(flipped, (rgba) => relativeLuminance(rgba) <= 0.05),
    );
  }

  const lightGray: unknown = lightColors.gray;
  if (lightGray == null || typeof lightGray !== 'object') {
    return;
  }
  const surface = parseCssColor(String(colors.surface));
  const isReadable = (background: RGBA, text: unknown) => {
    const seen =
      background[3] < 1 && surface
        ? blendColorOver(background, surface)
        : background;
    const textRgba = visibleOverSurface(text, seen);
    return textRgba == null || contrastRatio(textRgba, seen) >= 4.5;
  };
  const darkened = new Map<unknown, string>();

  for (const [step, value] of Object.entries(lightGray)) {
    const rgba = parseCssColor(String(value));
    if (rgba == null) {
      continue;
    }
    const isBackground = grayBackgrounds.includes(step);
    const flipped = parseCssColor(colors.gray[step])!;
    let dark = flipped;
    // The dark steps are text, and already turn light.
    if (isAccent(rgba) && (isBackground || RGBAToHSLA(...rgba)[2] > 50)) {
      dark = darkNeutral(rgba);
    }
    if (isBackground) {
      dark = darkenUntil(
        dark,
        (color) =>
          isReadable(color, colors.primaryText) &&
          // The initials in an Avatar.
          (step !== '30' || isReadable(color, colors.gray[80])),
      );
    }
    if (dark !== flipped) {
      colors.gray[step] = RGBAArrayToHex(dark);
      darkened.set(value, colors.gray[step]);
    }
  }
  for (const key of grayTokens) {
    if (darkened.has(lightColors[key])) {
      colors[key] = darkened.get(lightColors[key]);
    }
  }
}

/**
 * Fields that have the color of the surface in the light theme get a bit
 * lighter than the dark surface, like in a theme made with a dark surface.
 * Otherwise a field inside a card looks like a hole.
 */
function liftFieldsOffSurface(colors: LooseTokens, lightColors: LooseTokens) {
  const lightSurface = parseCssColor(String(lightColors.surface));
  const surface = parseCssColor(String(colors.surface));
  if (lightSurface == null || surface == null || surface[3] < 1) {
    return;
  }
  const surfaceHex = RGBAArrayToHex(surface);
  const lift = {
    formsBackground: 8,
    formsBackgroundHover: 16,
    formsBackgroundFocus: 16,
  };

  for (const [key, amount] of Object.entries(lift)) {
    const light = parseCssColor(String(lightColors[key]));
    if (light != null && light.every((part, i) => part === lightSurface[i])) {
      colors[key] = adjustColor(surfaceHex, amount);
    }
  }
}

/**
 * Lightens a color (and raises its alpha if needed) until it meets
 * `minContrast` against a dark `surface`. Returns `color` unchanged if it
 * already meets `minContrast` or cannot be parsed.
 */
function contrastOnSurface(
  color: string,
  surface: string,
  minContrast: number,
) {
  const colorRgba = parseCssColor(color);
  const surfaceRgba = parseCssColor(surface);
  if (colorRgba == null || surfaceRgba == null) {
    return color;
  }
  const seen = (rgb: readonly number[], alpha: number) => [
    rgb[0] * alpha + surfaceRgba[0] * (1 - alpha),
    rgb[1] * alpha + surfaceRgba[1] * (1 - alpha),
    rgb[2] * alpha + surfaceRgba[2] * (1 - alpha),
  ];
  if (
    contrastRatio(seen(colorRgba, colorRgba[3]), surfaceRgba) >= minContrast
  ) {
    return color;
  }
  const [h, s, startL, startA] = RGBAToHSLA(...colorRgba);

  for (let lightness = Math.ceil(startL); lightness <= 100; lightness += 1) {
    const rgb = HSLToRGB(h, s, lightness).map(Math.round);
    if (contrastRatio(seen(rgb, startA), surfaceRgba) >= minContrast) {
      return RGBAArrayToHex([...rgb, startA]);
    }
  }
  for (let alpha = startA + 0.05; alpha < 1; alpha += 0.05) {
    if (
      contrastRatio(seen([255, 255, 255], alpha), surfaceRgba) >= minContrast
    ) {
      return RGBAArrayToHex([255, 255, 255, alpha]);
    }
  }
  return '#ffffff';
}

/**
 * The slate gray scale, flipped for a dark surface. Gray-50 is muted text,
 * so it is made light enough to read on the surface. On a lighter dark
 * surface that makes it lighter than gray-60, so each step after it is made
 * at least as light as the one before. The scale then still goes from dark
 * to light.
 */
function darkGrayScale(surface: string) {
  const scale = {
    '05': '#020617',
    10: '#0f172a',
    20: '#1e293b',
    30: '#334155',
    40: '#475569',
    50: '#64748b',
    60: '#94a3b8',
    70: '#cbd5e1',
    80: '#e2e8f0',
    90: '#f1f5f9',
    95: '#f8fafc',
  };
  const surfaceRgba = parseCssColor(surface);
  if (surfaceRgba == null) {
    return scale;
  }
  let minContrast = 4.5;

  for (const key of [50, 60, 70, 80, 90, 95] as const) {
    scale[key] = contrastOnSurface(scale[key], surface, minContrast);
    minContrast = contrastRatio(hexToRGBA(scale[key]), surfaceRgba);
  }
  return scale;
}

/**
 * The slate gray scale for a light surface. Gray-50 is muted text, so on a
 * tinted surface, like `#f1f5f9`, it is made dark enough to read. Each step
 * after it is then made at least as dark, so the scale still goes from light
 * to dark.
 */
function lightGrayScale(surface: string) {
  const scale = {
    '05': '#f8fafc',
    10: '#f1f5f9',
    20: '#e2e8f0',
    30: '#cbd5e1',
    40: '#94a3b8',
    50: '#64748b',
    60: '#475569',
    70: '#334155',
    80: '#1e293b',
    90: '#0f172a',
    95: '#020617',
  };
  keepReadable(scale, surface);
  return scale;
}

/**
 * Makes gray-50 readable on `surface` (4.5:1), and each step after it at
 * least as readable as the one before.
 */
function keepReadable(scale: Record<string, string>, surface: string) {
  const surfaceRgba = parseCssColor(surface);
  if (surfaceRgba == null) {
    return;
  }
  let minContrast = 4.5;

  for (const key of ['50', '60', '70', '80', '90', '95']) {
    const color = scale[key];
    // A gray the theme sets as `var()` can not be measured.
    if (typeof color !== 'string' || parseCssColor(color) == null) {
      return;
    }
    scale[key] = readableOn(color, [surface], minContrast);
    const placed = parseCssColor(scale[key])!;
    const visible =
      placed[3] < 1 ? blendColorOver(placed, surfaceRgba) : placed;
    minContrast = contrastRatio(visible, surfaceRgba);
  }
}

/**
 * Whether a theme is dark, from the lightness of its surface color.
 */
export function isDarkTheme(theme: Pick<Theme, 'tokens'>) {
  const surface = parseSurfaceColor(String(theme.tokens.colors.surface));
  return surface != null && relativeLuminance(surface) < 0.179;
}

// A see-through surface, like `transparent`, shows a page color we do not
// know, so it counts as a color that can not be read, like `var()`.
function parseSurfaceColor(surface: string) {
  const rgba = parseCssColor(surface);
  return rgba == null || rgba[3] === 0 ? null : rgba;
}

function visibleOverSurface(color: unknown, surface: RGBA | null) {
  const rgba = parseCssColor(String(color));
  return rgba && rgba[3] < 1 && surface ? blendColorOver(rgba, surface) : rgba;
}

function visibleFieldColors(surface: RGBA | null, fields: unknown[]) {
  return fields
    .map((field) => visibleOverSurface(field, surface))
    .filter((rgba) => rgba != null)
    .map((rgba) => RGBAArrayToHex(rgba));
}

// The surface to measure other colors on. A surface that can not be read
// gives a `var()`, which the color helpers can not read either, so they
// keep their colors as they are.
function surfaceToMeasure(surface: unknown) {
  return parseSurfaceColor(String(surface)) == null
    ? 'var(--colors-surface)'
    : String(surface);
}

// `data-gray-scale` for a theme in dark mode. Dark mode styles, like the
// Modal background, count on a flipped gray scale where gray-05 is dark. A
// dark theme that keeps light grays is `light`, so Modal does not paint a
// light background under light text. ThemeScope does the same check for
// its `data-mode`.
function themeGrayScale(theme: Pick<Theme, 'tokens'>): 'dark' | 'light' {
  const gray05 = parseCssColor(String(theme.tokens.colors.gray['05']));
  return isDarkTheme(theme) &&
    gray05 != null &&
    relativeLuminance(gray05) < 0.179
    ? 'dark'
    : 'light';
}

// `0` is fine for `border-radius` and `padding`, but in `calc()` and `max()`
// it is a number, not a length, and the whole expression breaks. Components
// do math with radius and spacing tokens, so give a zero a unit.
function withZeroUnit<T extends ThemeScale | undefined>(scale: T): T {
  if (scale == null) {
    return scale;
  }
  return withZeroUnitKeys(scale, Object.keys(scale));
}

// The same for some of the tokens in a group, like `borders.width`.
function withZeroUnitKeys<T extends object | undefined>(
  group: T,
  keys: string[],
): T {
  if (group == null) {
    return group;
  }
  const result: Record<string, unknown> = { ...group };

  for (const key of keys) {
    if (result[key] === 0 || result[key] === '0') {
      result[key] = '0px';
    }
  }
  return result as T;
}

// Only what is CSS, as the group can also have tokens of the app itself.
function getFieldTokens(group: unknown): FieldTokens {
  if (typeof group !== 'object' || group == null) {
    return {};
  }
  const tokens = withZeroUnitKeys(group as Record<string, unknown>, [
    'padding',
    'radius',
  ]);
  const css = (value: unknown) =>
    typeof value === 'string' ? value : undefined;

  return {
    padding: css(tokens.padding),
    radius: css(tokens.radius),
    shadow: css(tokens.shadow),
  };
}

// The color of the edge of a raised box. Dark text gives a dark edge, light
// text in dark mode a light one, where a shadow can not be seen. A CSS
// variable, so `convertToDarkTheme` keeps it. Without the variable, as in a
// theme with `primaryText: undefined`, the shadow would be dropped, so it
// falls back to the text color of the box.
const shadowEdge = (percent: number) =>
  `color-mix(in srgb, var(--colors-primary-text, currentColor) ${percent}%, transparent)`;

export function createTheme<Definition extends ThemeDefinition>(
  theme: Definition,
): FullThemeDefinition<Definition> {
  return _createTheme(theme);
}

// Keep these optional in the inferred Theme type for prebuilt themes that
// predate button shadows. New themes always get both defaults.
const defaultButtonShadows: Pick<
  NonNullable<ThemeDefinition['button']>,
  'containedShadow' | 'containedActiveShadow'
> = {
  containedShadow: 'none',
  containedActiveShadow: 'none',
};

function _createTheme<Definition extends ThemeDefinition>(theme: Definition) {
  const {
    id = `theme-${new Date().getTime() * Math.random()}`,
    breakpoints = defaultBreakpoints,
    zIndex,
    colors = {},
    spacing,
    fonts,
    borderRadius,
    shadows,
    focusRing,
    cursor,
    borders,
    typography,
    button,
    segmentedControl,
    ...customTokens
  } = theme;
  // They stay in `customTokens` too, as an app can have its own under this name.
  const fields = getFieldTokens(theme.fields);

  const {
    primary: primaryOverride,
    secondary = '#ea580c',
    danger = '#e11d48',
    warning = '#f59e0b',
    success = '#15803d',
    info = '#0369a1',
    base: baseOverride,
    surface = '#ffffff',
    gray: grayOverrides,
    red: redOverrides,
    selection: selectionOverrides,
    ...restColorsWithBase
  } = colors;

  const restColors = restColorsWithBase;
  const surfaceRgba = parseSurfaceColor(surface);
  const measuredSurface = surfaceToMeasure(surface);
  const primaryText =
    typeof restColors.primaryText === 'string'
      ? restColors.primaryText
      : contrastTextColor(measuredSurface, '#0f172a', '#f8fafc');

  const white = '#fff';
  const black = '#000';
  const darkSurface =
    surfaceRgba != null && relativeLuminance(surfaceRgba) < 0.179;
  // A dark surface gets the header color of the page, not white.
  const base = baseOverride ?? (darkSurface ? surface : '#ffffff');
  // Near-black, or a light slate on a dark surface so it stays visible
  const primary = primaryOverride ?? (darkSurface ? '#e2e8f0' : '#0f172a');
  const primaryRgba = parseCssColor(primary);
  // A near-black primary can not get darker, so its hover color gets
  // lighter instead.
  const blackishPrimary =
    primaryRgba != null && relativeLuminance(primaryRgba) < 0.02;
  const linkText = linkTextColor(primary, info, primaryText, measuredSurface);
  // Text on the selection is picked for its background, so selected text
  // stays readable on a light primary color.
  const selectionBackground =
    selectionOverrides?.background ?? adjustColor(primary, 10);
  const selection = {
    ...selectionOverrides,
    background: selectionBackground,
    text:
      selectionOverrides?.text ??
      selectionTextColor(selectionBackground, measuredSurface, white),
  };
  // A dark surface gets the slate scale flipped, so gray-05 is dark, like
  // dark mode makes it. Hover backgrounds, like gray-10, then stay dark
  // under the light text. Grays the theme sets win.
  const gray = {
    ...(darkSurface ? darkGrayScale(surface) : lightGrayScale(measuredSurface)),
    ...grayOverrides,
  };
  const activeText = activeTextColor(primary, gray, measuredSurface);
  // Light text on a dark field: the theme's own gray-40, or a light slate.
  const darkFieldMutedText = grayOverrides?.[40] ?? '#94a3b8';
  const formsBackground = darkSurface ? adjustColor(surface, 8) : white;
  const formsBackgroundHover = darkSurface ? adjustColor(surface, 16) : white;
  // Placeholder text is read, so it is readable on the field in every state,
  // also when the theme sets the field backgrounds.
  const formsTextPlaceholder = readableOn(
    darkSurface ? darkFieldMutedText : gray[50],
    visibleFieldColors(surfaceRgba, [
      restColors.formsBackground ?? formsBackground,
      restColors.formsBackgroundHover ?? formsBackgroundHover,
      restColors.formsBackgroundFocus ?? formsBackgroundHover,
    ]),
  );

  const red = {
    '05': '#fef2f2',
    10: '#fee2e2',
    20: '#fecaca',
    30: '#fca5a5',
    40: '#f87171',
    50: '#ef4444',
    60: '#dc2626',
    70: '#b91c1c',
    80: '#991b1b',
    90: '#7f1d1d',
    95: '#450a0a',
    ...redOverrides,
  };

  const result = {
    id,
    tokens: {
      ...customTokens,
      ...(segmentedControl != null && {
        segmentedControl: normalizeSegmentedControl(
          segmentedControl as SegmentedControlTokens,
        ),
      }),
      spacing: {
        auto: 'auto',
        none: '0px',
        xxs: '2px',
        xs: '4px',
        s: '8px',
        m: '16px',
        l: '24px',
        xl: '32px',
        xxl: '64px',
        ...withZeroUnit(spacing),
      },
      fonts: {
        base: 'Inter',
        // A real value instead of `inherit`. A custom property set to
        // `inherit` takes the value from the parent element, which breaks
        // themes that are scoped to an element instead of `:root`.
        // A theme with its own base font uses it for headings too. The
        // library does not load fonts: without Plus Jakarta Sans, headings
        // use the base font.
        heading:
          fonts?.base == null
            ? `'Plus Jakarta Sans', var(--fonts-base), ${systemFonts}`
            : `var(--fonts-base), ${systemFonts}`,
        ...fonts,
      },
      colors: {
        base,
        surface,
        gray,
        red,
        linkText,
        activeText,
        primaryText,
        baseText:
          base === '#ffffff'
            ? gray[70]
            : contrastTextColor(
                base,
                '#1f2937',
                '#f9fafb',
                '#1f2937',
                measuredSurface,
              ),
        primary,
        onPrimary: contrastTextColor(
          primary,
          '#111827',
          white,
          white,
          measuredSurface,
        ),
        secondary,
        primaryLight: adjustColor(primary, 20),
        primaryDark: adjustColor(primary, blackishPrimary ? 32 : -20),
        secondaryLight: adjustColor(secondary, 20),
        secondaryDark: adjustColor(secondary, -20),
        danger,
        onDanger: contrastTextColor(
          danger,
          '#111827',
          white,
          white,
          measuredSurface,
        ),
        // The status colors as text on the surface and on a tint
        dangerText: statusTextColor(danger, measuredSurface),
        warningText: statusTextColor(warning, measuredSurface),
        successText: statusTextColor(success, measuredSurface),
        infoText: statusTextColor(info, measuredSurface),
        dangerLight: adjustColor(danger, 20),
        dangerDark: adjustColor(danger, -20),
        warning,
        onWarning: contrastTextColor(
          warning,
          '#111827',
          white,
          '#111827',
          measuredSurface,
        ),
        warningTint: '#fde68a',
        warningLight: '#fffbeb',
        success,
        onSuccess: contrastTextColor(
          success,
          '#111827',
          white,
          white,
          measuredSurface,
        ),
        successTint: '#a7f3d0',
        successLight: '#ecfdf5',
        info,
        infoTint: '#bae6fd',
        infoLight: '#f0f9ff',
        white,
        black,
        // The flipped gray-20 can be the surface color itself.
        border:
          darkSurface && grayOverrides?.[20] == null
            ? adjustColor(surface, 30)
            : gray[20],
        // Not from `gray`: dark themes often flip that scale
        tooltipBackground: '#0f172a',
        tooltipBorder: '#1e293b',
        tooltipText: '#f8fafc',
        // Form specific colors
        formsBorder: darkSurface ? adjustColor(surface, 35) : gray[30],
        formsBorderHover: darkSurface ? adjustColor(surface, 55) : gray[40],
        formsBorderFocus: 'transparent',
        formsBorderDisabled: darkSurface ? adjustColor(surface, 25) : gray[20],
        formsBorderError: red[60],
        formsBorderWidth: '1px',
        formsBorderRadius: fields.radius ?? '10px',
        formsPadding: fields.padding ?? '10px',
        formsBackground,
        formsBackgroundHover,
        formsBackgroundFocus: formsBackgroundHover,
        formsBackgroundDisabled: darkSurface
          ? adjustColor(surface, 4)
          : gray['05'],
        formsBackgroundError: darkSurface
          ? 'color-mix(in srgb, var(--colors-danger) 15%, var(--colors-surface))'
          : red['05'],
        formsText: darkSurface ? '#f9fafb' : gray[90],
        formsTextDisabled: darkSurface ? darkFieldMutedText : gray[50],
        formsTextError: darkSurface ? '#f9fafb' : gray[90],
        formsTextPlaceholder,
        formsError: red[60],
        formsShadow: fields.shadow ?? '0 1px 2px rgba(15, 23, 42, 0.06)',
        selection,
        ...withZeroUnitKeys(restColors, [
          'formsBorderWidth',
          'formsBorderRadius',
          'formsPadding',
        ]),
      },
      // Layers of light shadow instead of one heavy one: a sharp one where
      // the box meets the page, and softer, wider ones under it. The first
      // layer is the edge, so a white box shows on a white page. On level 1
      // it is soft, as menus and popovers also have a border, and a sharp
      // line next to it would make the border look thick. Level 2 is for
      // boxes without a border, like the date picker, and has a sharp edge.
      shadows: {
        elevation0: 'none',
        elevation1: `0 0 1px ${shadowEdge(20)}, 0 1px 2px rgba(15, 23, 42, 0.06), 0 2px 6px -1px rgba(15, 23, 42, 0.06), 0 8px 20px -8px rgba(15, 23, 42, 0.12)`,
        elevation2: `0 0 0 1px ${shadowEdge(7)}, 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 12px -4px rgba(15, 23, 42, 0.08), 0 20px 40px -12px rgba(15, 23, 42, 0.16)`,
        ...shadows,
      },
      borderRadius: {
        s: '8px',
        m: '14px',
        ...withZeroUnit(borderRadius),
      },
      focusRing: {
        width: '2px',
        // Fields hide their border on focus, so the ring must be visible on
        // its own: 3:1 on the surface, also for a light primary color.
        color: readableColor(primary, measuredSurface, primaryText, 3),
        ...withZeroUnitKeys(focusRing, ['width']),
      },
      zIndex: zIndex ?? Array.from({ length: 10 }).map((_, i) => i * 100),
      cursor: {
        pointer: 'pointer',
        ...cursor,
      },
      borders: {
        width: '1px',
        style: 'solid',
        ...withZeroUnitKeys(borders, ['width']),
      },
      typography: {
        scale: 1,
        ...typography,
      },
      button: {
        fontSize: '16px',
        fontWeight: 600,
        textTransform: 'none',
        letterSpacing: 'normal',
        ...defaultButtonShadows,
        ...button,
        height: {
          s: '32px',
          m: '44px',
          l: '52px',
          ...button?.height,
        },
      },
    },
    breakpoints,
  };

  return result as typeof result & {
    tokens: typeof result.tokens &
      Omit<Definition, ThemeOptionKey> & {
        colors: typeof result.tokens.colors &
          WithZeroUnit<
            DefinitionValue<Definition, 'colors'>,
            'formsBorderWidth' | 'formsBorderRadius' | 'formsPadding'
          >;
        spacing: typeof result.tokens.spacing &
          WithZeroUnit<DefinitionValue<Definition, 'spacing'>>;
        fonts: typeof result.tokens.fonts &
          DefinitionValue<Definition, 'fonts'>;
        borderRadius: typeof result.tokens.borderRadius &
          WithZeroUnit<DefinitionValue<Definition, 'borderRadius'>>;
        shadows: typeof result.tokens.shadows &
          DefinitionValue<Definition, 'shadows'>;
        focusRing: typeof result.tokens.focusRing &
          WithZeroUnit<DefinitionValue<Definition, 'focusRing'>, 'width'>;
        cursor: typeof result.tokens.cursor &
          DefinitionValue<Definition, 'cursor'>;
        borders: typeof result.tokens.borders &
          WithZeroUnit<DefinitionValue<Definition, 'borders'>, 'width'>;
        typography: typeof result.tokens.typography &
          DefinitionValue<Definition, 'typography'>;
        button: typeof result.tokens.button &
          DefinitionValue<Definition, 'button'>;
        // Not set in a theme without the tokens.
        segmentedControl?: SegmentedControlValue<
          DefinitionValue<Definition, 'segmentedControl'>
        >;
      };
  };
}

// SegmentedControl does math with these. A zero like `inset: '0'` gets a
// unit, as `calc(0 - 3px)` is invalid, like the radius and spacing tokens.
// A count font size in `%` becomes `em`: both count from the font size of
// the segment, but in the padding math a `%` would count from the width.
function normalizeSegmentedControl(
  tokens: SegmentedControlTokens,
): SegmentedControlTokens {
  const percent =
    typeof tokens.count?.fontSize === 'string'
      ? tokens.count.fontSize.match(/^\s*(-?\d*\.?\d+)%\s*$/)
      : null;
  return withZeroUnitKeys(
    {
      ...tokens,
      ...(tokens.height != null && {
        height: withZeroUnitKeys(tokens.height, ['s', 'm']),
      }),
      ...(percent != null && {
        count: { ...tokens.count, fontSize: `${Number(percent[1]) / 100}em` },
      }),
    },
    ['inset', 'radius'],
  );
}

const defaultTheme = createTheme({ id: 'dmk-default' });

/**
 * The default look of earlier versions: a bright blue, gray form fields,
 * 4px corners and large buttons. Pass it to `createTheme` to keep that look.
 * It is a light theme, so set the surface-based tokens yourself if you change
 * `surface` to a dark color.
 */
export const classicTheme = {
  colors: {
    primary: '#0074d9',
    secondary: '#a2c14e',
    danger: '#d2322d',
    warning: '#fbbf24',
    success: '#047857',
    info: '#0c5460',
    primaryText: '#1f2937',
    gray: {
      '05': '#f9fafb',
      10: '#f3f4f6',
      20: '#e5e7eb',
      30: '#d1d5db',
      40: '#9ca3af',
      50: '#6b7280',
      60: '#4b5563',
      70: '#374151',
      80: '#1f2937',
      90: '#111827',
      95: '#030712',
    },
    warningTint: adjustColor('#fff3cd', -10),
    warningLight: '#fff3cd',
    successTint: adjustColor('#d4edda', -10),
    successLight: '#d4edda',
    infoTint: adjustColor('#d1ecf1', -10),
    infoLight: '#d1ecf1',
    tooltipBackground: '#303538',
    tooltipBorder: '#424548',
    tooltipText: '#ffffff',
    formsBorderDisabled: '#ccc',
    formsBorderRadius: '4px',
    formsPadding: '8px',
    formsBackground: '#f9fafb',
    formsBackgroundDisabled: '#f3f4f6',
    formsText: '#4b5563',
    formsTextError: '#4b5563',
    formsShadow:
      '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.06)',
  },
  shadows: {
    elevation1: '0 1px 2px rgba(0, 0, 0, 0.1), 0 1px 4px rgba(0, 0, 0, 0.1)',
    elevation2:
      '0px 3px 1px -2px rgba(0,0,0,0.2),0px 2px 2px 0px rgba(0,0,0,0.14),0px 1px 5px 0px rgba(0,0,0,0.12)',
  },
  fonts: { heading: `var(--fonts-base), ${systemFonts}` },
  borderRadius: { s: '4px', m: '6px' },
  focusRing: { width: '2px', color: 'rgba(64, 122, 230, 0.6)' },
  button: {
    fontSize: '18px',
    height: { m: '48px', l: '56px' },
  },
} satisfies ThemeDefinition;

export type Theme = typeof defaultTheme;

export type Spacing = keyof Theme['tokens']['spacing'];
export type Colors = keyof Theme['tokens']['colors'];

export interface ThemeContextValue<ThemeType extends Theme = Theme> {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  darkMode: boolean;
  setDarkMode: Dispatch<SetStateAction<boolean>>;
  tokens: CSSPropertyAccessorProxy<ThemeType['tokens']>;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: defaultTheme,
  setTheme: () => {},
  darkMode: false,
  setDarkMode: () => false,
  tokens: cssProxy(defaultTheme.tokens),
});
const ThemeDepthContext = createContext(0);

const darkModeKey = 'dmk-dark-mode';
const darkModeQuery = '(prefers-color-scheme: dark)';

export interface ThemeProviderProps {
  theme?: Theme;
  darkTheme?: Theme;
  children: ReactNode;
  injectCssCustomProperties?: boolean;
  /**
   * Whether or not to allow the automatic dark mode
   */
  allowDarkMode?: boolean;
  respectDefaultDarkMode?: boolean;
  /**
   * The nonce of your Content Security Policy. It goes on the inline
   * `<style>` with the theme and the `<script>` for dark mode, so a strict
   * policy does not block them.
   */
  nonce?: string;
}

export function ThemeProvider({
  theme = defaultTheme,
  darkTheme,
  children,
  injectCssCustomProperties = true,
  allowDarkMode = false,
  respectDefaultDarkMode = false,
  nonce,
}: ThemeProviderProps) {
  const depth = use(ThemeDepthContext) + 1;
  const providerId = useRef(Symbol('ThemeProvider'));
  const [currentThemeDefinition, setCurrentThemeDefinition] = useState(theme);
  const [previousThemeProp, setPreviousThemeProp] = useState(theme);

  if (theme !== previousThemeProp) {
    setPreviousThemeProp(theme);
    setCurrentThemeDefinition(theme);
  }

  // Without dark mode, the dark theme is never shown, so it is not made.
  const darkThemeDefinition = useMemo(
    () =>
      allowDarkMode
        ? (darkTheme ?? convertToDarkTheme(currentThemeDefinition))
        : currentThemeDefinition,
    [allowDarkMode, currentThemeDefinition, darkTheme],
  );

  // The server cannot know the system setting, so it renders light mode,
  // like when nothing matches. The CSS below shows the right colors until
  // hydration is done.
  const hydrated = useClientOnly();
  const systemDarkMode = useMedia(darkModeQuery);
  const defaultDarkMode = hydrated && systemDarkMode;
  const [darkModePreference, setDarkMode] = useStorageState(
    darkModeKey,
    respectDefaultDarkMode ? defaultDarkMode : false,
  );
  const darkMode = allowDarkMode && darkModePreference;
  const currentTheme = darkMode ? darkThemeDefinition : currentThemeDefinition;
  // A theme that is dark by itself gets dark scroll bars and native inputs
  // too, also without dark mode. `data-mode` stays with dark mode.
  const colorScheme = getColorScheme(currentTheme, darkMode);
  const themeVariables = getThemeVariables(currentTheme);

  const themeColor = currentTheme.tokens.colors.base;
  const parsedThemeColor = parseCssColor(themeColor);
  const directMetaColor =
    parsedThemeColor == null ? undefined : RGBAArrayToHex(parsedThemeColor);

  // The server cannot know the system setting or the saved choice. Until
  // hydration is done, the CSS has both modes and picks one with a media
  // query, and the script below applies a saved choice.
  const darkModeMedia = respectDefaultDarkMode ? darkModeQuery : 'not all';
  const serverCss =
    !hydrated && allowDarkMode && injectCssCustomProperties
      ? `${getRootCss(currentThemeDefinition, false)}@media ${darkModeMedia}{${getRootCss(darkThemeDefinition, true)}}`
      : null;

  useEffect(() => {
    if (!hydrated || directMetaColor != null) {
      return;
    }
    probeGlobalTheme(providerId.current);
    // `currentTheme` and `injectCssCustomProperties` keep this effect in sync
    // with the insertion effect below, which marks probed bases for resolution
    // and may update CSS variables that `themeColor` references.
  }, [
    directMetaColor,
    currentTheme,
    injectCssCustomProperties,
    darkMode,
    hydrated,
  ]);

  // What a finger pressed does not look pressed while it scrolls or swipes.
  useEffect(watchTouchDrags, []);

  useInsertionEffect(() => {
    registerGlobalTheme(providerId.current, depth);
    return () => unregisterGlobalTheme(providerId.current);
  }, [depth]);

  useInsertionEffect(() => {
    // Inline variables would hide the server CSS and the script
    if (!hydrated) {
      return;
    }
    updateGlobalTheme(providerId.current, {
      injectCssCustomProperties,
      variables: injectCssCustomProperties ? themeVariables : undefined,
      mode: darkMode ? 'dark' : 'light',
      grayScale: darkMode ? themeGrayScale(currentTheme) : 'light',
      colorScheme,
      themeColor,
      metaColor: directMetaColor,
      needsMetaProbe: directMetaColor == null,
    });
  }, [
    depth,
    currentTheme,
    injectCssCustomProperties,
    darkMode,
    colorScheme,
    hydrated,
  ]);

  const value = useMemo(
    () => ({
      theme: currentTheme,
      tokens: cssProxy(currentTheme.tokens),
      setTheme: setCurrentThemeDefinition,
      darkMode,
      setDarkMode,
    }),
    [currentTheme, darkMode, setDarkMode],
  );

  // The variables of a ThemeScope around this provider win over the ones on
  // the page root, so its look does too.
  const isInScope = use(ThemeScopeContext) != null;
  const scopeAppearance = use(ListGroupAppearanceContext);
  const listGroupAppearance = isInScope
    ? scopeAppearance
    : (currentTheme.tokens as ThemeDefinition).listGroup?.appearance;

  return (
    <ThemeDepthContext value={depth}>
      <ThemeContext value={value}>
        {injectCssCustomProperties && (
          <style data-dmk-theme="" nonce={nonce}>
            {serverCss ?? getRootCss(currentTheme, darkMode)}
          </style>
        )}
        {serverCss != null && (
          <script
            nonce={nonce}
            dangerouslySetInnerHTML={{ __html: darkModeScript }}
          />
        )}
        <BreakpointsProvider
          breakpoints={currentTheme.breakpoints}
          nonce={nonce}
        >
          <ListGroupAppearanceContext value={listGroupAppearance}>
            {children}
          </ListGroupAppearanceContext>
        </BreakpointsProvider>
      </ThemeContext>
    </ThemeDepthContext>
  );
}

function getColorScheme(theme: Theme, darkMode: boolean) {
  return darkMode || isDarkTheme(theme) ? 'dark' : 'light';
}

function getRootCss(theme: Theme, darkMode: boolean) {
  const variables = Object.entries(getThemeVariables(theme))
    .map(([key, token]) => `--${key}:${token};`)
    .join('');
  return `:root{${variables}--theme-color:${theme.tokens.colors.base};color-scheme:${getColorScheme(theme, darkMode)};}`;
}

/**
 * Runs before the first paint, right after the theme `<style>`. The style
 * has the light rule first and the dark rule in a media query. When the user
 * has saved a choice, the script adds a copy of that rule at the end. The
 * HTML is not changed, so hydration still matches, and the rule is gone when
 * React updates the style.
 */
const darkModeScript = `(function(){try{var v=localStorage.getItem(${JSON.stringify(darkModeKey)});if(v==null)return;var s=document.currentScript.previousElementSibling.sheet,r=s.cssRules;s.insertRule((JSON.parse(v)?r[1].cssRules[0]:r[0]).cssText,r.length)}catch(e){}})()`;

export function useTheme<ThemeType extends Theme = Theme>() {
  return use(ThemeContext) as unknown as ThemeContextValue<ThemeType>;
}

const NO_QUERIES: string[] = [];

export function useBreakpoints() {
  const breakpoints = use(BreakpointsContext);
  // Without a ThemeProvider, follow the default breakpoints, like the CSS
  // for responsive props in styles.css does.
  const fallback = useMedia(
    breakpoints == null ? defaultBreakpoints : NO_QUERIES,
  );
  return breakpoints ?? fallback;
}

export function useTokens<ThemeType extends Theme = Theme>() {
  const { tokens } = useTheme<ThemeType>();
  return tokens;
}

export function useDarkMode() {
  const { darkMode, setDarkMode } = useTheme();
  return [darkMode, setDarkMode] as const;
}

const BreakpointsContext = createNamedContext<boolean[] | null>(
  'BreakpointsContext',
  null,
);

function BreakpointsProvider({
  breakpoints,
  nonce,
  children,
}: {
  breakpoints: string[];
  nonce?: string;
  children: ReactNode;
}) {
  const value = useMedia(breakpoints);
  // styles.css has the CSS for the default breakpoints.
  const css = useMemo(
    () =>
      breakpoints.join() === defaultBreakpoints.join()
        ? null
        : breakpointsCss(breakpoints),
    [breakpoints],
  );
  return (
    <BreakpointsContext value={value}>
      {css != null && (
        <style data-dmk-breakpoints="" nonce={nonce}>
          {css}
        </style>
      )}
      {children}
    </BreakpointsContext>
  );
}

interface GlobalThemeState {
  depth: number;
  injectCssCustomProperties?: boolean;
  variables?: Record<string, string | number | boolean>;
  mode?: 'light' | 'dark';
  grayScale?: 'light' | 'dark';
  colorScheme?: 'light' | 'dark';
  themeColor?: string;
  metaColor?: string;
  needsMetaProbe?: boolean;
}

const globalThemes = new Map<symbol, GlobalThemeState>();
const originalProperties = new Map<
  string,
  { value: string; priority: string }
>();
// `data-mode` and `data-gray-scale` on body before the first provider.
const bodyAttributes = { mode: 'data-mode', grayScale: 'data-gray-scale' };
let originalBodyAttributes: Record<string, string | null> = {};
let originalMeta: { element: Element | null; content: string | null } | null =
  null;

function getActiveGlobalTheme(
  predicate?: (state: GlobalThemeState) => boolean,
) {
  return Array.from(globalThemes.values()).reduce<GlobalThemeState | undefined>(
    (current, state) => {
      if (predicate && !predicate(state)) {
        return current;
      }
      return current == null || state.depth >= current.depth ? state : current;
    },
    undefined,
  );
}

function probeMetaColor(themeColor: string) {
  const div = document.createElement('div');
  div.style.background = themeColor;
  document.body.appendChild(div);
  let color: string;
  try {
    color = window.getComputedStyle(div).backgroundColor;
  } finally {
    div.remove();
  }
  const parsed = parseCssColor(color);
  return parsed == null ? undefined : RGBAArrayToHex(parsed);
}

function probeActiveGlobalTheme(active: GlobalThemeState) {
  active.needsMetaProbe = false;
  active.metaColor = probeMetaColor(active.themeColor!);
  applyGlobalTheme();
}

function probeGlobalTheme(id: symbol) {
  const active = getActiveGlobalTheme();
  if (active === globalThemes.get(id) && active?.needsMetaProbe) {
    probeActiveGlobalTheme(active);
  }
}

function registerGlobalTheme(id: symbol, depth: number) {
  if (globalThemes.size === 0) {
    originalBodyAttributes = Object.fromEntries(
      Object.values(bodyAttributes).map((name) => [
        name,
        document.body.getAttribute(name),
      ]),
    );
    const element = document.querySelector('meta[name="theme-color"]');
    originalMeta = {
      element,
      content: element?.getAttribute('content') ?? null,
    };
  }
  globalThemes.set(id, { depth });
}

function updateGlobalTheme(id: symbol, change: Partial<GlobalThemeState>) {
  const state = globalThemes.get(id);
  // Effects run after the insertion effect has registered the provider.
  /* v8 ignore next 3 */
  if (state == null) {
    return;
  }
  Object.assign(state, change);
  applyGlobalTheme();
}

function unregisterGlobalTheme(id: symbol) {
  globalThemes.delete(id);
  const active = applyGlobalTheme();
  if (active == null) {
    originalProperties.clear();
    originalMeta = null;
  } else if (active.needsMetaProbe) {
    probeActiveGlobalTheme(active);
  }
}

function applyGlobalTheme() {
  const active = getActiveGlobalTheme();
  // The deepest provider that writes variables. When none does, the
  // deepest provider still sets color-scheme and --theme-color.
  const activeVars =
    getActiveGlobalTheme((state) => state.injectCssCustomProperties === true) ??
    active;
  const root = document.documentElement;
  const variables = activeVars?.variables ?? {};
  const properties: Record<string, string | number | boolean> = {
    ...Object.fromEntries(
      Object.entries(variables).map(([key, value]) => [`--${key}`, value]),
    ),
    ...(activeVars?.themeColor == null
      ? {}
      : { '--theme-color': activeVars.themeColor }),
    ...(activeVars?.colorScheme == null
      ? {}
      : { 'color-scheme': activeVars.colorScheme }),
  };

  for (const property of Object.keys(properties)) {
    if (!originalProperties.has(property)) {
      originalProperties.set(property, {
        value: root.style.getPropertyValue(property),
        priority: root.style.getPropertyPriority(property),
      });
    }
  }
  for (const [property, original] of originalProperties) {
    if (property in properties) {
      root.style.setProperty(property, String(properties[property]));
    } else {
      restoreStyleProperty(root, property, original.value, original.priority);
    }
  }

  for (const [key, name] of Object.entries(bodyAttributes)) {
    const value =
      active?.[key as keyof typeof bodyAttributes] ??
      originalBodyAttributes[name];
    if (value == null) {
      document.body.removeAttribute(name);
    } else {
      document.body.setAttribute(name, value);
    }
  }

  let meta = document.querySelector('meta[name="theme-color"]');
  if (active != null && meta == null) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  if (active?.metaColor != null) {
    meta?.setAttribute('content', active.metaColor);
    // originalMeta is always set while a provider is registered.
    /* v8 ignore start */
  } else if (originalMeta != null) {
    /* v8 ignore stop */
    if (originalMeta.content == null) {
      meta?.removeAttribute('content');
    } else {
      meta?.setAttribute('content', originalMeta.content);
    }
  }
  if (active == null && originalMeta?.element == null) {
    meta?.remove();
  }
  return active;
}

function restoreStyleProperty(
  element: HTMLElement,
  property: string,
  value: string,
  priority: string,
) {
  if (value === '') {
    element.style.removeProperty(property);
  } else {
    element.style.setProperty(property, value, priority);
  }
}

function blendColorOver(foreground: RGBA, background: RGBA): RGBA {
  const alpha = foreground[3];
  return [
    foreground[0] * alpha + background[0] * (1 - alpha),
    foreground[1] * alpha + background[1] * (1 - alpha),
    foreground[2] * alpha + background[2] * (1 - alpha),
    1,
  ];
}

function contrastTextColor(
  color: string,
  dark = '#1f2937',
  light = '#f9fafb',
  unknown = dark,
  surface?: string,
) {
  if (typeof color !== 'string') {
    return unknown;
  }
  const rgba = parseCssColor(color);
  if (rgba == null) {
    return unknown;
  }
  const surfaceRgba = surface != null ? parseCssColor(surface) : null;
  const seen =
    rgba[3] < 1 && surfaceRgba != null
      ? blendColorOver(rgba, surfaceRgba)
      : rgba;
  const darkContrast = contrastRatio(seen, hexToRGBA(dark));
  const lightContrast = contrastRatio(seen, hexToRGBA(light));
  if (Math.max(darkContrast, lightContrast) < 4.5) {
    return relativeLuminance(seen) > 0.179 ? '#000' : '#fff';
  }
  return darkContrast >= lightContrast ? dark : light;
}

/**
 * The text of the current item in a menu, like the current page in the
 * sidebar: `color` (the primary color), made darker or lighter until it is
 * readable (4.5:1) on the gray-20 background of the item, and on the
 * surface too when one color can be readable on both. The item wins, as
 * the text is on it. A see-through gray-20 is measured on the sidebar
 * (gray-05) on the surface. Unlike links, it stays the primary color when
 * that looks like the text, as the bold text on the gray background shows
 * the item.
 */
function activeTextColor(
  color: string,
  gray: Record<string, unknown> | undefined,
  surface: string,
) {
  const seen = seenColor([gray?.[20], gray?.['05'], surface]);
  const item = seen == null ? [] : [RGBAArrayToHex(seen)];
  const onBoth = readableOn(color, [...item, surface]);
  // When no color is readable on both, `readableOn` gives black or white,
  // which can fail on either. Then the item wins, and the color only
  // changes if it must. On one background some color is always readable,
  // so there `readableOn` gives back the color only when it is readable.
  const readableOnEach = [item, [surface]].every(
    (background) => readableOn(onBoth, background) === onBoth,
  );
  return readableOnEach ? onBoth : readableOn(color, item);
}

/**
 * The color seen where `layers` (top first) lie on each other: a
 * see-through layer is mixed with the ones under it. The last layer is
 * taken as opaque, like the surface in the other helpers. Null when a
 * layer that shows can not be measured, like `var()`.
 */
function seenColor([top, ...under]: readonly unknown[]): RGBA | null {
  const rgba = parseCssColor(String(top));
  if (rgba == null) {
    return null;
  }
  const alpha = rgba[3];
  if (alpha === 1 || under.length === 0) {
    return [rgba[0], rgba[1], rgba[2], 1];
  }
  const below = seenColor(under);
  if (below == null) {
    return null;
  }
  const [r, g, b] = [0, 1, 2].map(
    (i) => rgba[i] * alpha + below[i] * (1 - alpha),
  );
  return [r, g, b, 1];
}

/**
 * The color for links. Links are not underlined, so they need a color that
 * looks different from the text: the primary color, else the info color,
 * else a blue, made readable on the surface (4.5:1). See-through colors are
 * measured on top of the surface. Text that can not be measured, such as
 * `var()`, is taken to be the default text color for the surface.
 */
function linkTextColor(
  primary: string,
  info: string,
  text: string,
  surface: string,
) {
  const primaryRgba = parseCssColor(primary);
  const textRgba =
    parseCssColor(text) ??
    parseCssColor(contrastTextColor(surface, '#0f172a', '#f8fafc'));
  if (primaryRgba == null || textRgba == null) {
    return primary;
  }
  const surfaceRgba = parseCssColor(surface);
  const seen = (rgba: RGBA): RGBA => {
    const alpha = rgba[3];
    if (alpha === 1 || surfaceRgba == null || surfaceRgba[3] !== 1) {
      return rgba;
    }
    const [r, g, b] = [0, 1, 2].map((i) =>
      Math.round(rgba[i] * alpha + surfaceRgba[i] * (1 - alpha)),
    );
    return [r, g, b, 1];
  };
  const seenText = seen(textRgba);
  const differs = (rgba: RGBA) => contrastRatio(seen(rgba), seenText) >= 1.5;
  if (differs(primaryRgba)) {
    // Darker or lighter until it is readable, like a light orange on white.
    const readablePrimary = readableOn(primary, [surface]);
    const readableRgba = parseCssColor(readablePrimary);
    if (readableRgba != null && differs(readableRgba)) {
      return readablePrimary;
    }
  }

  for (const color of [info, '#0369a1']) {
    const rgba = parseCssColor(color);
    if (rgba == null) {
      continue;
    }
    const opaque = rgba[3] === 1 ? color : RGBAArrayToHex(seen(rgba));
    const readable = readableColor(
      opaque,
      surface,
      RGBAArrayToHex([...seenText.slice(0, 3), 1]),
    );
    const readableRgba = parseCssColor(readable);
    if (readableRgba != null && differs(readableRgba)) {
      return readable;
    }
  }
  // No color is both readable and clearly different from the text, like on
  // a green surface. Readable comes first.
  return readableOn(primary, [surface]);
}

/**
 * Text for selected text on `background`. A see-through background is
 * measured on top of `surface`, as that is the color the user sees.
 * `unknown` is used when the colors can not be measured.
 */
function selectionTextColor(
  background: string,
  surface: string,
  unknown: string,
) {
  const rgba = measureColor(background);
  if (rgba == null) {
    return unknown;
  }
  const alpha = rgba[3];
  if (alpha === 1) {
    return contrastTextColor(RGBAArrayToHex(rgba), '#111827', '#fff', unknown);
  }
  // Under a see-through surface is a color we do not know
  const surfaceRgba = measureColor(surface);
  if (surfaceRgba == null || surfaceRgba[3] !== 1) {
    return unknown;
  }
  const seen = [0, 1, 2].map(
    (i) => rgba[i] * alpha + surfaceRgba[i] * (1 - alpha),
  );
  return contrastTextColor(
    RGBAArrayToHex([...seen, 1]),
    '#111827',
    '#fff',
    unknown,
  );
}

/**
 * Like `parseCssColor`, but also reads `color-mix(in srgb, …)` of two colors
 * it can read, like the ones `adjustColor` and `convertToDarkTheme` make.
 */
function measureColor(value: string): RGBA | null {
  const rgba = parseCssColor(value);
  if (rgba != null) {
    return rgba;
  }

  const match = value.trim().match(/^color-mix\(\s*in\s+srgb\s*,(.*)\)$/i);
  if (match == null) {
    return null;
  }
  const parts = splitTopLevel(match[1]).map(readMixPart);
  if (parts.length !== 2 || parts.some((part) => part == null)) {
    return null;
  }
  const [[first, firstPercent], [second, secondPercent]] = parts as [
    [RGBA, number | null],
    [RGBA, number | null],
  ];

  // Missing percentages, and percentages that do not add up to 100%, work
  // like in CSS: the sum is scaled to 100%, and a sum below that is
  // used for the alpha.
  const p1 = firstPercent ?? 100 - (secondPercent ?? 50);
  const p2 = secondPercent ?? 100 - p1;
  const sum = p1 + p2;
  if (p1 < 0 || p2 < 0 || sum <= 0) {
    return null;
  }
  const [w1, w2] = [p1 / sum, p2 / sum];

  // Mixed with premultiplied alpha, like the browser does
  const alpha = first[3] * w1 + second[3] * w2;
  const channels = [0, 1, 2].map((i) =>
    alpha === 0
      ? 0
      : (first[i] * first[3] * w1 + second[i] * second[3] * w2) / alpha,
  );
  return [
    channels[0],
    channels[1],
    channels[2],
    alpha * Math.min(1, sum / 100),
  ];
}

// The CSS color names, each with its hex color, like `aliceblueff0f8ff`.
// The last six letters are the color. Read into a map on first use.
const namedColorTable =
  'alicebluef0f8ff antiquewhitefaebd7 aqua00ffff aquamarine7fffd4 ' +
  'azuref0ffff beigef5f5dc bisqueffe4c4 black000000 ' +
  'blanchedalmondffebcd blue0000ff blueviolet8a2be2 browna52a2a ' +
  'burlywooddeb887 cadetblue5f9ea0 chartreuse7fff00 chocolated2691e ' +
  'coralff7f50 cornflowerblue6495ed cornsilkfff8dc crimsondc143c ' +
  'cyan00ffff darkblue00008b darkcyan008b8b darkgoldenrodb8860b ' +
  'darkgraya9a9a9 darkgreen006400 darkgreya9a9a9 darkkhakibdb76b ' +
  'darkmagenta8b008b darkolivegreen556b2f darkorangeff8c00 ' +
  'darkorchid9932cc darkred8b0000 darksalmone9967a darkseagreen8fbc8f ' +
  'darkslateblue483d8b darkslategray2f4f4f darkslategrey2f4f4f ' +
  'darkturquoise00ced1 darkviolet9400d3 deeppinkff1493 ' +
  'deepskyblue00bfff dimgray696969 dimgrey696969 dodgerblue1e90ff ' +
  'firebrickb22222 floralwhitefffaf0 forestgreen228b22 fuchsiaff00ff ' +
  'gainsborodcdcdc ghostwhitef8f8ff goldffd700 goldenroddaa520 ' +
  'gray808080 green008000 greenyellowadff2f grey808080 honeydewf0fff0 ' +
  'hotpinkff69b4 indianredcd5c5c indigo4b0082 ivoryfffff0 khakif0e68c ' +
  'lavendere6e6fa lavenderblushfff0f5 lawngreen7cfc00 ' +
  'lemonchiffonfffacd lightblueadd8e6 lightcoralf08080 ' +
  'lightcyane0ffff lightgoldenrodyellowfafad2 lightgrayd3d3d3 ' +
  'lightgreen90ee90 lightgreyd3d3d3 lightpinkffb6c1 lightsalmonffa07a ' +
  'lightseagreen20b2aa lightskyblue87cefa lightslategray778899 ' +
  'lightslategrey778899 lightsteelblueb0c4de lightyellowffffe0 ' +
  'lime00ff00 limegreen32cd32 linenfaf0e6 magentaff00ff maroon800000 ' +
  'mediumaquamarine66cdaa mediumblue0000cd mediumorchidba55d3 ' +
  'mediumpurple9370db mediumseagreen3cb371 mediumslateblue7b68ee ' +
  'mediumspringgreen00fa9a mediumturquoise48d1cc ' +
  'mediumvioletredc71585 midnightblue191970 mintcreamf5fffa ' +
  'mistyroseffe4e1 moccasinffe4b5 navajowhiteffdead navy000080 ' +
  'oldlacefdf5e6 olive808000 olivedrab6b8e23 orangeffa500 ' +
  'orangeredff4500 orchidda70d6 palegoldenrodeee8aa palegreen98fb98 ' +
  'paleturquoiseafeeee palevioletreddb7093 papayawhipffefd5 ' +
  'peachpuffffdab9 perucd853f pinkffc0cb plumdda0dd powderblueb0e0e6 ' +
  'purple800080 rebeccapurple663399 redff0000 rosybrownbc8f8f ' +
  'royalblue4169e1 saddlebrown8b4513 salmonfa8072 sandybrownf4a460 ' +
  'seagreen2e8b57 seashellfff5ee siennaa0522d silverc0c0c0 ' +
  'skyblue87ceeb slateblue6a5acd slategray708090 slategrey708090 ' +
  'snowfffafa springgreen00ff7f steelblue4682b4 tand2b48c teal008080 ' +
  'thistled8bfd8 tomatoff6347 turquoise40e0d0 violetee82ee ' +
  'wheatf5deb3 whiteffffff whitesmokef5f5f5 yellowffff00 ' +
  'yellowgreen9acd32';

let namedColors: Map<string, RGBA> | undefined;

function namedColor(name: string): RGBA | null {
  if (namedColors == null) {
    namedColors = new Map([['transparent', [0, 0, 0, 0]]]);
    for (const entry of namedColorTable.split(' ')) {
      namedColors.set(
        entry.slice(0, -6),
        parseHexColor(`#${entry.slice(-6)}`)!,
      );
    }
  }
  return namedColors.get(name.toLowerCase()) ?? null;
}

/** A color with an optional percentage before or after it. */
function readMixPart(part: string): [RGBA, number | null] | null {
  const match = part
    .trim()
    .match(/^(?:(\d*\.?\d+)%\s+)?(.*?)(?:\s+(\d*\.?\d+)%)?$/);
  const [, before, color, after] = match!;
  if (before != null && after != null) {
    return null;
  }
  const rgba = parseCssColor(color);
  const percent = before ?? after;
  return rgba == null ? null : [rgba, percent == null ? null : +percent];
}

/** Splits at commas that are not inside parentheses. */
function splitTopLevel(value: string) {
  const parts = [''];
  let depth = 0;

  for (const char of value) {
    if (char === ',' && depth === 0) {
      parts.push('');
      continue;
    }
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    parts[parts.length - 1] += char;
  }
  return parts;
}

/**
 * The color on `background`. Mixed with `text` until the contrast is
 * `minContrast` (4.5:1 for text), as little as possible.
 */
function readableColor(
  color: string,
  background: string,
  text: string,
  minContrast = 4.5,
) {
  const colorRgba = parseCssColor(color);
  const backgroundRgba = parseCssColor(background);
  const textRgba = parseCssColor(text);
  if (colorRgba == null || backgroundRgba == null || textRgba == null) {
    return color;
  }
  const visibleColor =
    colorRgba[3] < 1 ? blendColorOver(colorRgba, backgroundRgba) : colorRgba;
  if (contrastRatio(visibleColor, backgroundRgba) >= minContrast) {
    return color;
  }

  for (let percent = 5; percent < 100; percent += 5) {
    const mixed = [0, 1, 2].map((i) =>
      Math.round(
        (visibleColor[i] * (100 - percent) + textRgba[i] * percent) / 100,
      ),
    );
    if (contrastRatio(mixed, backgroundRgba) >= minContrast) {
      return RGBAArrayToHex([...mixed, 1]);
    }
  }
  return text;
}

/**
 * A status color (danger, warning, success, info) as text on `background`,
 * and on a tint of `tintColor` (25%, like the background of an Alert). The tint color is
 * the status color, also when `color` is a text color set by the theme.
 *
 * Unlike `readableColor`, it makes the color darker or lighter instead of
 * mixing in the text color, so a pale color keeps its hue and does not turn
 * gray. It goes the way that needs the smallest change. When no lightness
 * works, it returns black or white, whichever is more readable.
 */
function statusTextColor(color: string, background: string, tintColor = color) {
  const minContrast = 4.5;
  const backgroundRgba = parseCssColor(background);
  const colorRgba = parseCssColor(color);
  if (colorRgba == null || backgroundRgba == null) {
    return color;
  }
  // What is seen: a see-through color shows the surface behind it
  const visible = (rgba: RGBA) =>
    [0, 1, 2].map((i) => rgba[i] * rgba[3] + backgroundRgba[i] * (1 - rgba[3]));
  const tintRgba = visible(parseCssColor(tintColor) ?? colorRgba);
  const tint = [0, 1, 2].map(
    (i) => tintRgba[i] * 0.25 + backgroundRgba[i] * 0.75,
  );
  const score = (rgb: readonly number[]) =>
    Math.min(contrastRatio(rgb, backgroundRgba), contrastRatio(rgb, tint));

  const seen = visible(colorRgba);
  if (score(seen) >= minContrast) {
    return colorRgba[3] === 1 ? color : RGBAArrayToHex([...seen, 1]);
  }

  const [h, s, l] = RGBAToHSLA(...(seen as [number, number, number]), 1);
  const found = [-1, 1].flatMap((step) => {
    for (let lightness = l; step < 0 ? lightness > 0 : lightness < 100;) {
      lightness = Math.min(100, Math.max(0, lightness + step));
      const rgb = HSLToRGB(h, s, lightness).map(Math.round);
      if (score(rgb) >= minContrast) {
        return [{ rgb, change: Math.abs(lightness - l) }];
      }
    }
    return [];
  });
  if (found.length > 0) {
    const [nearest] = found.sort((x, y) => x.change - y.change);
    return RGBAArrayToHex([...nearest.rgb, 1]);
  }

  return score([0, 0, 0]) > score([255, 255, 255]) ? '#000000' : '#ffffff';
}

/**
 * `color` made darker or lighter, as little as it takes, until it is
 * readable on each of `backgrounds`. It keeps its hue. A see-through color
 * is measured on top of each background. Backgrounds that can not be
 * measured, like `var()`, are left out. Without one to measure on, or when
 * `color` can not be measured, it returns `color`.
 */
function readableOn(
  color: string,
  backgrounds: readonly string[],
  minContrast = 4.5,
) {
  const colorRgba = parseCssColor(color);
  const measured = backgrounds
    .map((background) => parseCssColor(background))
    .filter((rgba): rgba is RGBA => rgba != null);
  if (colorRgba == null || measured.length === 0) {
    return color;
  }
  const score = (rgba: RGBA) =>
    Math.min(
      ...measured.map((background) =>
        contrastRatio(
          [0, 1, 2].map(
            (i) => rgba[i] * rgba[3] + background[i] * (1 - rgba[3]),
          ),
          background,
        ),
      ),
    );
  if (score(colorRgba) >= minContrast) {
    return color;
  }
  const [h, s, l, a] = RGBAToHSLA(...colorRgba);

  for (let change = 1; change <= 100; change += 1) {
    for (const lightness of [l - change, l + change]) {
      if (lightness < 0 || lightness > 100) {
        continue;
      }
      const [r, g, b] = HSLToRGB(h, s, lightness).map(Math.round);
      if (score([r, g, b, a]) >= minContrast) {
        return RGBAArrayToHex([r, g, b, a]);
      }
    }
  }
  return score([0, 0, 0, 1]) > score([255, 255, 255, 1])
    ? '#000000'
    : '#ffffff';
}

function contrastRatio(a: readonly number[], b: readonly number[]) {
  const [x, y] = [relativeLuminance(a), relativeLuminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function relativeLuminance(channels: readonly number[]) {
  return channels.slice(0, 3).reduce((sum, channel, index) => {
    const value = channel / 255;
    const linear =
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

export function hexToRGBA(hex: string) {
  const color = parseHexColor(hex);
  if (color == null) {
    throw new Error(`Invalid hex: ${hex.replace(/^#/, '')}`);
  }

  return color;
}

const numberPattern = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/;

function splitColorArgs(
  inner: string,
  expectedChannels: number,
  allowComma: boolean,
): { channels: string[]; alpha: string | undefined; legacy: boolean } | null {
  const trimmed = inner.trim();
  if (trimmed.includes(',')) {
    if (!allowComma || trimmed.includes('/')) {
      return null;
    }
    const parts = trimmed.split(',').map((part) => part.trim());
    if (
      (parts.length !== expectedChannels &&
        parts.length !== expectedChannels + 1) ||
      parts.some((part) => part === '' || /\s/.test(part))
    ) {
      return null;
    }
    return {
      channels: parts.slice(0, expectedChannels),
      alpha: parts[expectedChannels],
      legacy: true,
    };
  }
  const slashParts = trimmed.split('/');
  if (slashParts.length > 2) {
    return null;
  }
  const channels = slashParts[0].trim().split(/\s+/).filter(Boolean);
  if (channels.length !== expectedChannels) {
    return null;
  }
  if (slashParts.length === 1) {
    return { channels, alpha: undefined, legacy: false };
  }
  const alpha = slashParts[1].trim();
  if (alpha === '' || /\s/.test(alpha)) {
    return null;
  }
  return { channels, alpha, legacy: false };
}

/**
 * Parses hex, `rgb()`, `hsl()`, `oklch()`, `oklab()` and `color(srgb ...)`
 * colors, and CSS color names like `white`. Returns `null` for anything
 * else, such as `var()`.
 */
function parseCssColor(value: string): RGBA | null {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) {
    return parseHexColor(trimmed);
  }
  if (/^[a-z]+$/i.test(trimmed)) {
    return namedColor(trimmed);
  }

  const match = trimmed.match(/^(rgba?|hsla?|oklch|oklab|color)\(([^()]*)\)$/i);
  if (match == null) {
    return null;
  }

  const type = match[1].toLowerCase();
  const isColorFn = type === 'color';
  const args = splitColorArgs(
    match[2],
    isColorFn ? 4 : 3,
    type.startsWith('rgb') || type.startsWith('hsl'),
  );
  if (args == null) {
    return null;
  }

  let { channels } = args;
  if (isColorFn) {
    if (channels[0].toLowerCase() !== 'srgb') {
      return null;
    }
    channels = channels.slice(1);
  }

  const allowNone = !args.legacy;
  // `50%` is half of `max`, a plain number is used as is, `none` is 0
  const read = (part: string, max: number) => {
    const lower = part.toLowerCase();
    if (lower === 'none') {
      return allowNone ? 0 : NaN;
    }
    const isPercent = lower.endsWith('%');
    const raw = isPercent ? lower.slice(0, -1) : lower;
    if (!numberPattern.test(raw)) {
      return NaN;
    }
    const number = Number(raw);
    return isPercent ? (number / 100) * max : number;
  };

  const [first, second, third] = channels;
  if (args.legacy) {
    if (type.startsWith('rgb')) {
      const percentCount = channels.filter((part) => part.endsWith('%')).length;
      if (percentCount !== 0 && percentCount !== 3) {
        return null;
      }
    } else if (!second.endsWith('%') || !third.endsWith('%')) {
      return null;
    }
  }

  const rgb = type.startsWith('rgb')
    ? [read(first, 255), read(second, 255), read(third, 255)]
    : isColorFn
      ? [read(first, 1) * 255, read(second, 1) * 255, read(third, 1) * 255]
      : type.startsWith('hsl')
        ? HSLToRGB(
            readHue(first, allowNone),
            read(second, 100),
            read(third, 100),
          )
        : type === 'oklab'
          ? OKLabToRGB(read(first, 1), read(second, 0.4), read(third, 0.4))
          : OKLCHToRGB(
              read(first, 1),
              Math.max(0, read(second, 0.4)),
              readHue(third, allowNone),
            );
  const alpha = args.alpha == null ? 1 : read(args.alpha, 1);

  if ([...rgb, alpha].some((channel) => !Number.isFinite(channel))) {
    return null;
  }

  const [r, g, b] = rgb.map((channel) =>
    Math.round(Math.min(255, Math.max(0, channel))),
  );
  return [r, g, b, Math.min(1, Math.max(0, alpha))];
}

const hueScale = {
  deg: 1,
  turn: 360,
  rad: 180 / Math.PI,
  grad: 0.9,
} as const;

/**
 * A CSS hue in degrees from 0 to 360. It can also be in `turn`, `rad`,
 * `grad` or `none`.
 */
function readHue(value: string, allowNone: boolean) {
  const lower = value.toLowerCase();
  if (lower === 'none') {
    return allowNone ? 0 : NaN;
  }
  const unitMatch = lower.match(/(deg|rad|grad|turn)$/);
  const raw = unitMatch == null ? lower : lower.slice(0, -unitMatch[0].length);
  if (!numberPattern.test(raw)) {
    return NaN;
  }
  const unit = (unitMatch?.[1] ?? 'deg') as keyof typeof hueScale;
  const degrees = Number(raw) * hueScale[unit];
  return ((degrees % 360) + 360) % 360;
}

/**
 * `s` and `l` are percentages from 0 to 100. Returns channels from 0 to 255.
 */
function HSLToRGB(h: number, s: number, l: number) {
  h = ((h % 360) + 360) % 360;
  s = Math.min(100, Math.max(0, s)) / 100;
  l = Math.min(100, Math.max(0, l)) / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [channel(0), channel(8), channel(4)];
}

/**
 * OKLab / OKLCH to sRGB, see https://bottosson.github.io/posts/oklab/
 */
function OKLabToRGB(lightness: number, a: number, b: number) {
  if (
    !Number.isFinite(lightness) ||
    !Number.isFinite(a) ||
    !Number.isFinite(b)
  ) {
    return [NaN, NaN, NaN];
  }
  if (lightness <= 0) {
    return [0, 0, 0];
  }
  if (lightness >= 1) {
    return [255, 255, 255];
  }
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const gamma = (x: number) =>
    (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255;
  return [
    gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function OKLCHToRGB(lightness: number, chroma: number, hue: number) {
  const radians = (hue * Math.PI) / 180;
  return OKLabToRGB(
    lightness,
    chroma * Math.cos(radians),
    chroma * Math.sin(radians),
  );
}

function RGBAArrayToHex([r, g, b, a]: readonly number[]) {
  const toHex = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}${a === 1 ? '' : toHex(a * 255)}`;
}

export function RGBAToHex(rgba: string): string {
  const parsed = parseCssColor(rgba);
  return parsed == null ? '#ffffff' : RGBAArrayToHex(parsed);
}

export function RGBAToHSLA(r: number, g: number, b: number, a: number) {
  // Make r, g, and b fractions of 1
  r /= 255;
  g /= 255;
  b /= 255;

  // Find greatest and smallest channel values
  const cmin = Math.min(r, g, b);
  const cmax = Math.max(r, g, b);
  const delta = cmax - cmin;

  let [h, s, l] = [0, 0, 0];

  if (delta === 0) {
    h = 0;
  }
  // Red is max
  else if (cmax === r) {
    h = ((g - b) / delta) % 6;
  }
  // Green is max
  else if (cmax === g) {
    h = (b - r) / delta + 2;
  }
  // Blue is max
  else {
    h = (r - g) / delta + 4;
  }

  h = Math.round(h * 60);

  // Make negative hues positive behind 360°
  if (h < 0) {
    h += 360;
  }

  // Calculate lightness
  l = (cmax + cmin) / 2;

  // Calculate saturation
  s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  // Multiply l and s by 100
  s = +(s * 100).toFixed(1);
  l = +(l * 100).toFixed(1);

  return [h, s, l, a] as const;
}

export function hexToHSLA(hex: string) {
  return RGBAToHSLA(...hexToRGBA(hex));
}
