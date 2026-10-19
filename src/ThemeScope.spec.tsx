import { render, screen } from '@testing-library/react';

import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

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
