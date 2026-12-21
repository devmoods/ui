import { render, screen } from '@testing-library/react';
import { type CSSProperties, use } from 'react';

import { Modal } from './Modal';
import {
  convertToDarkTheme,
  createTheme,
  type SegmentedControlTokens,
  ThemeProvider,
} from './theme';
import { ThemeScope } from './ThemeScope';
import { ThemeScopeContext } from './themeScopeContext';
import { getThemeVariables, segmentedControlVariables } from './themeVariables';

test('<ThemeScope /> sets the color scheme from the theme', () => {
  render(
    <>
      <ThemeScope theme={createTheme({ colors: { surface: '#06131c' } })}>
        Dark
      </ThemeScope>
      <ThemeScope theme={createTheme({})} style={{ padding: 8 }}>
        Light
      </ThemeScope>
    </>,
  );

  expect(screen.getByText('Dark').style.colorScheme).toBe('dark');
  expect(screen.getByText('Light').style.colorScheme).toBe('light');
  expect(screen.getByText('Light').style.padding).toBe('8px');
});

test('<ThemeScope /> keeps theme tokens when a style variable is undefined', () => {
  const theme = createTheme({ colors: { primary: '#ff0000' } });
  let portalStyle: CSSProperties | undefined;
  function Portal() {
    portalStyle = use(ThemeScopeContext)?.style;
    return null;
  }
  render(
    <ThemeScope
      theme={theme}
      style={
        {
          '--colors-primary': undefined,
          '--colors-surface': '#00ff00',
          colorScheme: undefined,
          padding: undefined,
        } as CSSProperties
      }
    >
      Scope
      <Portal />
    </ThemeScope>,
  );

  const scope = screen.getByText('Scope');

  expect(scope.style.getPropertyValue('--colors-primary')).toBe('#ff0000');
  expect(scope.style.getPropertyValue('--colors-surface')).toBe('#00ff00');
  expect(scope.style.getPropertyValue('--theme-color')).toBe(
    theme.tokens.colors.base,
  );
  expect(scope.style.colorScheme).toBe('light');
  expect(portalStyle).toMatchObject({
    '--colors-primary': '#ff0000',
    '--colors-surface': '#00ff00',
    colorScheme: 'light',
  });
});

test('a nested theme without decorations resets the outer hero and button styles', () => {
  const outer = createTheme({
    theme: {
      heroBackground: 'linear-gradient(red, blue)',
      heroTitleWeight: 400,
    },
    button: {
      containedShadow: '0 3px black',
      containedActiveShadow: 'inset 0 2px black',
    },
  });
  // Both providers must accept themes built before the button shadow tokens.
  const base = createTheme({});
  const { fontSize, fontWeight, textTransform, letterSpacing, height } =
    base.tokens.button;
  const plain = {
    ...base,
    tokens: {
      ...base.tokens,
      button: { fontSize, fontWeight, textTransform, letterSpacing, height },
    },
  };
  render(
    <ThemeProvider theme={plain}>
      <ThemeScope theme={outer}>
        Outer
        <ThemeScope theme={plain}>Plain</ThemeScope>
      </ThemeScope>
    </ThemeProvider>,
  );

  const decorated = screen.getByText('Outer').style;
  const nested = screen.getByText('Plain').style;

  for (const [name, value, fallback] of [
    ['--theme-hero-background', 'linear-gradient(red, blue)', 'initial'],
    ['--theme-hero-title-weight', '400', 'initial'],
    ['--button-contained-shadow', '0 3px black', 'none'],
    ['--button-contained-active-shadow', 'inset 0 2px black', 'none'],
  ]) {
    expect(decorated.getPropertyValue(name)).toBe(value);
    expect(nested.getPropertyValue(name)).toBe(fallback);
  }
});

test('segmentedControl tokens are variables, and a nested theme without them gets the default look', () => {
  const outer = createTheme({
    segmentedControl: {
      background: '#e7eaef',
      height: { s: '44px' },
      checked: { fontWeight: 600 },
      count: { background: 'transparent' },
    },
  });
  render(
    <ThemeScope theme={outer}>
      Outer
      <ThemeScope theme={createTheme({})}>Plain</ThemeScope>
    </ThemeScope>,
  );

  const decorated = screen.getByText('Outer').style;
  const nested = screen.getByText('Plain').style;

  for (const [name, value] of [
    ['--segmented-control-background', '#e7eaef'],
    ['--segmented-control-height-s', '44px'],
    ['--segmented-control-checked-font-weight', '600'],
    ['--segmented-control-count-background', 'transparent'],
  ]) {
    expect(decorated.getPropertyValue(name)).toBe(value);
    // `initial` makes var() in SegmentedControl.module.scss use its default.
    expect(nested.getPropertyValue(name)).toBe('initial');
  }

  expect(decorated.getPropertyValue('--segmented-control-text')).toBe(
    'initial',
  );
});

test('every segmentedControl token is reset in a nested theme', () => {
  // Every token in SegmentedControlTokens, so a new one fails here until it
  // is in segmentedControlVariables too.
  const all: {
    [Key in keyof SegmentedControlTokens]-?: NonNullable<
      SegmentedControlTokens[Key]
    > extends object
      ? Required<NonNullable<SegmentedControlTokens[Key]>>
      : NonNullable<SegmentedControlTokens[Key]>;
  } = {
    background: 'a',
    shadow: 'a',
    radius: 'a',
    inset: 'a',
    height: { s: 'a', m: 'a' },
    fontSize: { s: 'a', m: 'a' },
    fontWeight: 'a',
    letterSpacing: 'a',
    paddingInline: 'a',
    flex: 'a',
    text: 'a',
    checked: { background: 'a', text: 'a', shadow: 'a', fontWeight: 'a' },
    count: {
      background: 'a',
      text: 'a',
      fontSize: 'a',
      fontWeight: 'a',
      padding: 'a',
      minWidth: 'a',
    },
  };
  const names = Object.keys(
    getThemeVariables(createTheme({ segmentedControl: all })),
  ).filter((name) => name.startsWith('segmented-control-'));

  expect(names.sort()).toEqual([...segmentedControlVariables].sort());
});

// A theme object made by an older version of the library has no
// activeText. Without its own variable, the current sidebar page in the
// scope would take the color of the theme around it.
test('<ThemeScope /> gives a theme without activeText its primary color', () => {
  const outer = createTheme({ colors: { primary: '#111111' } });
  const older = createTheme({ colors: { primary: '#00d9f5' } });
  delete (older.tokens.colors as Record<string, unknown>).activeText;
  render(
    <ThemeScope theme={outer}>
      Outer
      <ThemeScope theme={older}>Older</ThemeScope>
    </ThemeScope>,
  );

  expect(
    screen.getByText('Outer').style.getPropertyValue('--colors-active-text'),
  ).toBe('#111111');
  expect(
    screen.getByText('Older').style.getPropertyValue('--colors-active-text'),
  ).toBe('var(--colors-primary)');
  expect(
    screen.getByText('Older').style.getPropertyValue('--colors-primary'),
  ).toBe('#00d9f5');
});

test.each([
  ['light theme', createTheme({}), 'light'],
  ['dark theme with dark grays', convertToDarkTheme(createTheme({})), 'dark'],
  [
    'dark theme with light grays',
    createTheme({
      colors: { surface: '#06131c', gray: { '05': '#f8fafc' } },
    }),
    'light',
  ],
  [
    'dark surface with the default grays',
    createTheme({ colors: { surface: '#06131c' } }),
    'dark',
  ],
])(
  '<ThemeScope /> isolates data-mode on itself and portaled Modals (%s)',
  async (_label, theme, expectedMode) => {
    render(
      <ThemeScope theme={theme}>
        Scope
        <Modal isOpen title="Scoped modal">
          Body
        </Modal>
      </ThemeScope>,
    );

    expect(
      await screen.findByRole('dialog', { name: 'Scoped modal' }),
    ).toHaveAttribute('data-mode', expectedMode);
    expect(screen.getByText('Scope')).toHaveAttribute(
      'data-mode',
      expectedMode,
    );
  },
);

test('old themes use their own text color and normal type scale', () => {
  const older = createTheme({ colors: { primaryText: '#112233' } });
  delete (older.tokens as Record<string, unknown>).typography;
  for (const name of ['link', 'info', 'danger', 'warning', 'success']) {
    delete (older.tokens.colors as Record<string, unknown>)[`${name}Text`];
  }
  render(
    <ThemeScope theme={createTheme({ typography: { scale: 2 } })}>
      <ThemeScope theme={older}>
        <span style={{ opacity: 'calc(var(--typography-scale) / 2)' }}>
          Scale
        </span>
        {['link', 'info', 'danger', 'warning', 'success'].map((name) => (
          <span key={name} style={{ color: `var(--colors-${name}-text)` }}>
            {name}
          </span>
        ))}
      </ThemeScope>
    </ThemeScope>,
  );

  expect(getComputedStyle(screen.getByText('Scale')).opacity).toBe('0.5');

  for (const name of ['link', 'info', 'danger', 'warning', 'success']) {
    expect(getComputedStyle(screen.getByText(name)).color).toBe(
      'rgb(17, 34, 51)',
    );
  }
});
