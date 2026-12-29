import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';

import { createTheme, ThemeProvider } from './theme';
import { ThemePicker } from './ThemePicker';
import { getThemeStyle, ThemeScope } from './ThemeScope';

const green = createTheme({ colors: { primary: '#00aa00' } });
const blue = createTheme({ colors: { primary: '#0000aa' } });
const blueDark = createTheme({ colors: { primary: '#8888ff' } });

const options = [
  { value: 'green', label: 'Green', theme: green },
  { value: 'blue', label: 'Blue', theme: blue, darkTheme: blueDark },
];

test('submits the chosen theme with an external form', () => {
  render(
    <>
      <form id="settings" aria-label="Settings" />
      <ThemePicker
        label="Theme"
        name="theme"
        form="settings"
        options={options}
        value="green"
        onChange={vi.fn()}
      />
    </>,
  );

  const form = screen.getByRole<HTMLFormElement>('form');

  expect(new FormData(form).get('theme')).toBe('green');
});

test('<ThemeScope /> sets the theme variables on its element', () => {
  render(
    <ThemeScope theme={green} className="custom" style={{ padding: 4 }}>
      Inside
    </ThemeScope>,
  );

  const scope = screen.getByText('Inside');

  expect(scope).toHaveClass('custom');
  expect(scope.style.getPropertyValue('--colors-primary')).toBe('#00aa00');
  expect(scope.style.padding).toBe('4px');
  expect(getThemeStyle(blue)).toHaveProperty('--colors-primary', '#0000aa');
});

test('<ThemePicker /> picks a theme like radio buttons', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <ThemePicker
      label="Theme"
      options={options}
      value="green"
      onChange={onChange}
      className="custom"
    />,
  );

  const group = screen.getByRole('group', { name: 'Theme' });

  expect(group).toHaveClass('custom');
  expect(screen.getByRole('radio', { name: 'Green' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Blue' })).not.toBeChecked();

  await user.click(screen.getByRole('radio', { name: 'Blue' }));

  expect(onChange).toHaveBeenCalledWith('blue');

  // Each preview is in its own theme, and is hidden from screen readers.
  const previews = group.querySelectorAll<HTMLElement>(
    '[aria-hidden="true"][inert]',
  );

  expect(previews).toHaveLength(2);
  expect(group.querySelector('label div')).toBeNull();
  expect(previews[0].style.getPropertyValue('--colors-primary')).toBe(
    '#00aa00',
  );
});

test('<ThemePicker /> shows dark previews in dark mode', () => {
  localStorage.setItem('dmk-dark-mode', 'true');
  try {
    render(
      <ThemeProvider allowDarkMode>
        <ThemePicker
          label="Theme"
          name="theme"
          options={options}
          value="blue"
          onChange={() => {}}
        />
      </ThemeProvider>,
    );

    const radios = screen.getAllByRole('radio');

    expect(radios[0]).toHaveAttribute('name', 'theme');

    const previews = document.querySelectorAll<HTMLElement>('[inert]');

    // Made from the light theme, so it is not the light color.
    expect(previews[0].style.getPropertyValue('--colors-primary')).not.toBe(
      '#00aa00',
    );
    expect(previews[1].style.getPropertyValue('--colors-primary')).toBe(
      '#8888ff',
    );
  } finally {
    localStorage.clear();
  }
});

test('<ThemePicker /> makes each dark preview once', () => {
  // convertToDarkTheme copies the theme with JSON.stringify, which calls
  // toJSON.
  const copies = vi.fn(() => undefined);
  const counted = Object.assign(createTheme({}), { probe: { toJSON: copies } });
  const picker = (value: string) => (
    <ThemeProvider allowDarkMode>
      <ThemePicker
        label="Theme"
        options={[{ value: 'counted', label: 'Counted', theme: counted }]}
        value={value}
        onChange={() => {}}
      />
    </ThemeProvider>
  );
  localStorage.setItem('dmk-dark-mode', 'true');
  try {
    const { rerender } = render(picker('counted'));
    rerender(picker('other'));
    rerender(picker('counted'));

    expect(copies).toHaveBeenCalledTimes(1);
  } finally {
    localStorage.clear();
  }
});

test('<ThemePicker /> takes the props of its fieldset', () => {
  const ref = createRef<HTMLFieldSetElement>();
  render(
    <ThemePicker
      ref={ref}
      label="Theme"
      options={options}
      value="green"
      onChange={() => {}}
      name="theme"
      className="custom"
      style={{ marginTop: 8 }}
      data-testid="picker"
      aria-describedby="help"
      disabled
    />,
  );

  const group = screen.getByRole('group', { name: 'Theme' });

  expect(ref.current).toBe(group);
  expect(group).toHaveClass('custom');
  expect(group.className.split(' ').length).toBeGreaterThan(1);
  expect(group).toHaveStyle({ marginTop: '8px' });
  expect(group).toHaveAttribute('data-testid', 'picker');
  expect(group).toHaveAttribute('aria-describedby', 'help');
  // `name` is for the radio buttons, not the fieldset.
  expect(group).not.toHaveAttribute('name');
  expect(screen.getByRole('radio', { name: 'Green' })).toHaveAttribute(
    'name',
    'theme',
  );
  expect(screen.getByRole('radio', { name: 'Green' })).toBeDisabled();
});
