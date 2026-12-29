import { nativeLook } from './nativeLook';
import { RGBAToHex, convertToDarkTheme, createTheme } from './theme';
import { getThemeVariables } from './themeVariables';

const colors = { primary: '#305eb6', base: '#f1f3f6', surface: '#ffffff' };

type RGB = number[];

const toRGB = (color: string): RGB =>
  [1, 3, 5].map((i) => parseInt(RGBAToHex(color).slice(i, i + 2), 16));

const luminance = (color: RGB) => {
  const [r, g, b] = color.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: RGB, b: RGB) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

type Variables = ReturnType<typeof getThemeVariables>;

/** The color of a variable, also when it is in `var()` and `color-mix()`. */
function colorIn(variables: Variables, value: string): RGB {
  const mix = /color-mix\(in srgb, (.+) (\d+)%, (.+?\)?)\)$/.exec(value);
  if (mix) {
    const [first, second] = [mix[1], mix[3]].map((part) =>
      colorIn(variables, part),
    );
    const part = Number(mix[2]) / 100;
    return first.map((channel, i) => channel * part + second[i] * (1 - part));
  }

  const name = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  return name ? colorIn(variables, String(variables[name])) : toRGB(value);
}

/** `#ffffff80` as `rgba(255, 255, 255, 0.5)`, and the rest as it is. */
const toRgba = (color: string) =>
  color.replace(
    /^#(\w{6})(\w{2})$/,
    (_, hex: string, alpha: string) =>
      `rgba(${toRGB(`#${hex}`).join(', ')}, ${parseInt(alpha, 16) / 255})`,
  );

/** The contrast in the row of a menu that has focus. */
function menuContrast(theme: Parameters<typeof getThemeVariables>[0]) {
  const variables = getThemeVariables(theme);
  const color = (name: string) => {
    const value = String(variables[name]);
    return colorIn(variables, value.replace(/^inset 0 0 0 \S+ /, ''));
  };
  const surface = color('colors-surface');
  const background = String(variables['dropdown-menu-item-active-background']);
  // A see-through row shows the surface.
  const alpha = Number(
    /^rgba\(.*, ([\d.]+)\)$/.exec(toRgba(background))?.[1] ?? 1,
  );
  const row = colorIn(variables, background).map(
    (channel, i) => channel * alpha + surface[i] * (1 - alpha),
  );
  const ring = color('dropdown-menu-item-focus-shadow');

  return {
    row: contrast(row, surface),
    text: contrast(color('colors-primary-text'), row),
    danger: contrast(color('dropdown-menu-item-active-danger-text'), row),
    ring: Math.min(contrast(ring, row), contrast(ring, surface)),
  };
}

test('the native look has no colors of its own, and takes yours', () => {
  expect(nativeLook).not.toHaveProperty('colors');

  const variables = getThemeVariables(createTheme({ ...nativeLook, colors }));

  expect(variables).toMatchObject({
    'colors-primary': '#305eb6',
    'colors-forms-padding': '11px',
    'colors-forms-border-radius': '14px',
    'colors-forms-shadow': 'none',
    'button-pressed-scale': 0.96,
    'button-text-decoration': 'none',
    'mobile-page-background': 'var(--colors-base)',
    'dropdown-menu-radius': '20px',
    'dropdown-menu-item-active-font-weight': 400,
  });
});

test('fields set the form tokens, and the same tokens in colors win', () => {
  const { formsPadding, formsBorderRadius, formsShadow } = createTheme({
    colors: { formsPadding: '3px' },
    fields: { padding: '11px', radius: '14px' },
  }).tokens.colors;

  expect(formsPadding).toBe('3px');
  expect(formsBorderRadius).toBe('14px');
  // Not set, so it is as in a theme without `fields`.
  expect(formsShadow).toBe(createTheme({}).tokens.colors.formsShadow);
});

test('an app can still have tokens of its own in the new groups', () => {
  const theme = createTheme({
    fields: { labelGap: '4px', padding: '12px' },
    mobilePage: { headerGap: '8px', background: 'var(--colors-base)' },
    dropdownMenu: { arrowGap: '2px', radius: '8px' },
  });
  // Also a test that they still compile without a cast.
  const labelGap: string = theme.tokens.fields.labelGap;
  const headerGap: string = theme.tokens.mobilePage.headerGap;
  const arrowGap: string = theme.tokens.dropdownMenu.arrowGap;

  expect([labelGap, headerGap, arrowGap]).toEqual(['4px', '8px', '2px']);
  expect(getThemeVariables(theme)).toMatchObject({
    'fields-label-gap': '4px',
    'mobile-page-header-gap': '8px',
    'dropdown-menu-arrow-gap': '2px',
    'dropdown-menu-radius': '8px',
    'colors-forms-padding': '12px',
    'mobile-page-background': 'var(--colors-base)',
  });
});

test('the new groups take what an app had there before', () => {
  interface AppFields {
    labelGap: string;
  }
  interface AppPage {
    headerGap: string;
  }
  const ownFields: AppFields = { labelGap: '4px' };
  const ownPage: AppPage = { headerGap: '8px' };
  const theme = createTheme({ fields: ownFields, mobilePage: ownPage });
  // Also a test that they compile without a cast.
  const labelGap: string = theme.tokens.fields.labelGap;
  const headerGap: string = theme.tokens.mobilePage.headerGap;

  expect([labelGap, headerGap]).toEqual(['4px', '8px']);
  expect(getThemeVariables(theme)).toMatchObject({
    'fields-label-gap': '4px',
    'mobile-page-header-gap': '8px',
  });
});

test.each([0, false, 'wide'])(
  'one value and not a group is kept too: %s',
  (value) => {
    const theme = createTheme({
      fields: value,
      mobilePage: value,
      dropdownMenu: value,
    });

    expect(getThemeVariables(theme)).toMatchObject({
      fields: value,
      'mobile-page': value,
      'dropdown-menu': value,
      'colors-forms-padding': '10px',
    });
  },
);

test('only CSS values in fields change the form tokens', () => {
  const theme = createTheme({ fields: { padding: 0, radius: 8, shadow: {} } });

  expect(theme.tokens.colors).toMatchObject({
    formsPadding: '0px',
    formsBorderRadius: '10px',
  });
  expect(theme.tokens.fields.radius).toBe(8);
});

describe('a menu in automatic dark mode', () => {
  const dark = (dropdownMenu: unknown) =>
    getThemeVariables(
      convertToDarkTheme(createTheme({ dropdownMenu: dropdownMenu as object })),
    );

  test.each([
    ['white', '#ffffff'],
    ['var(--hover, white)', 'var(--hover, #ffffff)'],
  ])('turns the background %s dark, like %s', (byName, byHex) => {
    const name = 'dropdown-menu-item-active-background';
    const menu = (background: string) => ({ item: { active: { background } } });

    expect(dark(menu(byName))[name]).toBe(dark(menu(byHex))[name]);
    expect(dark(menu(byName))[name]).not.toMatch(/white|#fff/);
  });

  test('turns a color name in the shadow dark, like a hex color', () => {
    const shadow = (color: string) =>
      dark({ shadow: `0 0 3px ${color}` })['dropdown-menu-shadow'];

    expect(shadow('white')).toBe(shadow('#ffffff'));
    expect(shadow('white')).not.toContain('white');
  });

  test.each(['lightgreen', '#90ee90'])(
    'keeps the text readable on a strong background, %s',
    (background) => {
      const theme = createTheme({
        dropdownMenu: { item: { active: { background } } },
      });
      const variables = getThemeVariables(convertToDarkTheme(theme));
      const row = colorIn(
        variables,
        String(variables['dropdown-menu-item-active-background']),
      );

      for (const name of ['colors-primary-text', 'colors-danger-text']) {
        const text = colorIn(variables, String(variables[name]));

        expect(contrast(text, row)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  test.each([
    'rgba(0, 0, 0, 0.05)',
    '#0000000d',
    'rgba(0, 0, 0, 0.3)',
    'rgba(144, 238, 144, 0.9)',
    'rgba(0, 0, 0, 0.9)',
  ])(
    'shows a see-through background, under readable text, %s',
    (background) => {
      const { row, text, danger, ring } = menuContrast(
        convertToDarkTheme(
          createTheme({
            dropdownMenu: {
              item: {
                focusShadow: 'inset 0 0 0 2px black',
                active: { background },
              },
            },
          }),
        ),
      );

      // About what 5% black gives on white.
      expect(row).toBeGreaterThan(1.09);
      expect(text).toBeGreaterThanOrEqual(4.5);
      expect(danger).toBeGreaterThanOrEqual(4.5);
      expect(ring).toBeGreaterThanOrEqual(3);
    },
  );

  test('keeps the danger text of an app readable on its background', () => {
    const { danger } = menuContrast(
      convertToDarkTheme(
        createTheme({
          dropdownMenu: {
            item: {
              focusShadow: 'black',
              active: { background: '#ffe4e6', dangerText: 'darkred' },
            },
          },
        }),
      ),
    );

    expect(danger).toBeGreaterThanOrEqual(4.5);
  });

  test('a black ring turns light, and a black shadow stays black', () => {
    const theme = convertToDarkTheme(
      createTheme({
        ...nativeLook,
        colors,
        dropdownMenu: {
          ...nativeLook.dropdownMenu,
          shadow: '0 0 3px black',
          item: {
            ...nativeLook.dropdownMenu.item,
            focusShadow: 'inset 0 0 0 2px black',
          },
        },
      }),
    );

    expect(getThemeVariables(theme)).toMatchObject({
      'dropdown-menu-shadow': '0 0 3px black',
      'dropdown-menu-item-focus-shadow':
        expect.stringMatching(/^inset 0 0 0 2px #/),
    });
    expect(menuContrast(theme).ring).toBeGreaterThanOrEqual(3);
  });

  test('a soft shadow around the ring stays soft', () => {
    const ring = 'inset 0 0 0 2px white, 0 0 8px #00000033';

    expect(dark({ item: { focusShadow: ring } })).toMatchObject({
      'dropdown-menu-item-focus-shadow': ring,
    });
  });

  test('keeps the other tokens, and what is the own of an app', () => {
    expect(
      dark({ radius: '20px', variant: 'tan', item: { fontSize: '1em' } }),
    ).toMatchObject({
      'dropdown-menu-radius': '20px',
      'dropdown-menu-variant': 'tan',
      'dropdown-menu-item-font-size': '1em',
    });
    expect(dark('white')).toMatchObject({ 'dropdown-menu': 'white' });
  });
});

test('a theme without the new tokens resets them, so a nested one keeps the default look', () => {
  expect(getThemeVariables(createTheme({}))).toMatchObject({
    'button-pressed-scale': 'initial',
    'button-text-decoration': 'initial',
    'mobile-page-background': 'initial',
    'mobile-page-muted': 'initial',
    'dropdown-menu-radius': 'initial',
    'dropdown-menu-shadow': 'initial',
    'dropdown-menu-item-padding': 'initial',
    'dropdown-menu-item-font-size': 'initial',
    'dropdown-menu-item-focus-shadow': 'initial',
    'dropdown-menu-item-active-background': 'initial',
    'dropdown-menu-item-active-font-weight': 'initial',
    'dropdown-menu-item-active-danger-text': 'initial',
  });
});

describe('the row of a menu that has focus', () => {
  test.each([
    { name: 'the example', colors },
    { name: 'a dark blue surface', colors: { surface: '#1e293b' } },
    { name: 'an orange primary color', colors: { primary: '#ffa500' } },
  ])('can be read, and its ring seen, with $name', ({ colors: palette }) => {
    const theme = createTheme({ ...nativeLook, colors: palette });

    for (const shown of [theme, convertToDarkTheme(theme)]) {
      const { text, danger, ring } = menuContrast(shown);

      expect(text).toBeGreaterThanOrEqual(4.5);
      expect(danger).toBeGreaterThanOrEqual(4.5);
      expect(ring).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('counts with an intent in a SegmentedControl on the page', () => {
  // The colors of the example in llms.txt.
  test.each([
    {
      name: 'light',
      colors: {
        primary: '#305eb6',
        base: '#f1f3f6',
        surface: '#ffffff',
        primaryText: '#171a22',
      },
    },
    {
      name: 'dark',
      colors: {
        primary: '#91bbff',
        base: '#101216',
        surface: '#1b1e24',
        primaryText: '#f5f6f9',
      },
    },
  ])('can be read, $name', ({ colors: palette }) => {
    const tokens = createTheme({ ...nativeLook, colors: palette }).tokens
      .colors;
    const tint =
      Number(/ (\d+)%/.exec(nativeLook.segmentedControl.background)![1]) / 100;
    const text = toRGB(palette.primaryText);
    const track = toRGB(palette.base).map(
      (value, i) => text[i] * tint + value * (1 - tint),
    );

    const onTrack = [
      tokens.warningText,
      tokens.dangerText,
      tokens.successText,
    ].map((color) => contrast(toRGB(color), track));
    const onFill = [
      [tokens.onWarning, tokens.warning],
      [tokens.onDanger, tokens.danger],
      [tokens.onSuccess, tokens.success],
    ].map(([color, fill]) => contrast(toRGB(color), toRGB(fill)));

    expect(Math.min(...onTrack)).toBeGreaterThanOrEqual(4.5);
    expect(Math.min(...onFill)).toBeGreaterThanOrEqual(4.5);
  });
});
