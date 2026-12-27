import { nativeLook } from './nativeLook';
import { RGBAToHex, convertToDarkTheme, createTheme } from './theme';
import { getThemeVariables } from './themeVariables';

const colors = { primary: '#305eb6', base: '#f1f3f6', surface: '#ffffff' };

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
      convertToDarkTheme(createTheme({ dropdownMenu: dropdownMenu as {} })),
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

  test('turns a color name in the shadows dark, like a hex color', () => {
    const shadows = (color: string) => {
      const variables = dark({
        shadow: `0 0 3px ${color}`,
        item: { focusShadow: `inset 0 0 0 2px ${color}` },
      });
      return [
        variables['dropdown-menu-shadow'],
        variables['dropdown-menu-item-focus-shadow'],
      ];
    };

    expect(shadows('white')).toEqual(shadows('#ffffff'));
    expect(shadows('white').join()).not.toContain('white');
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
  });
});

describe('counts with an intent in a SegmentedControl on the page', () => {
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
