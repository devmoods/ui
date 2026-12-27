import { nativeLook } from './nativeLook';
import { createTheme } from './theme';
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
    fields: { labelGap: '4px' },
    mobilePage: { headerGap: '8px' },
  });
  // Also a test that they still compile without a cast.
  const labelGap: string = theme.tokens.fields.labelGap;
  const headerGap: string = theme.tokens.mobilePage.headerGap;

  expect([labelGap, headerGap]).toEqual(['4px', '8px']);
  expect(getThemeVariables(theme)).toMatchObject({
    'fields-label-gap': '4px',
    'mobile-page-header-gap': '8px',
    'colors-forms-padding': '10px',
  });
});

test('a theme without the new tokens resets them, so a nested one keeps the default look', () => {
  expect(getThemeVariables(createTheme({}))).toMatchObject({
    'button-pressed-scale': 'initial',
    'button-text-decoration': 'initial',
    'mobile-page-background': 'initial',
    'mobile-page-muted': 'initial',
  });
});
