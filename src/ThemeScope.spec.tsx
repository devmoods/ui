import { render, screen } from '@testing-library/react';
import { type CSSProperties, use } from 'react';

import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';
import { ThemeScopeContext } from './themeScopeContext';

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
