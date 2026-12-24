import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Logo } from './Logo';
import { createTheme, ThemeProvider } from './theme';

const shapes = (root: ParentNode) =>
  Array.from(root.querySelectorAll('path'), (path) => [
    path.getAttribute('d'),
    path.getAttribute('stroke-width'),
  ]);

test('<Logo /> shows the library name', () => {
  render(<Logo />);

  expect(screen.getByText('@devmoods/ui')).toBeInTheDocument();
});

test('<Logo /> has the same mark as the favicon', () => {
  const file = readFileSync(
    join(__dirname, '..', 'public', 'favicon.svg'),
    'utf8',
  );
  const favicon = new DOMParser().parseFromString(file, 'image/svg+xml');
  const { container } = render(<Logo />);

  expect(shapes(container)).toHaveLength(2);
  expect(shapes(container)).toEqual(shapes(favicon));
});

test('the mark of <Logo /> is hidden for screen readers', () => {
  render(<Logo as="a" href="/" />);

  expect(screen.getByRole('link')).toHaveAccessibleName('@devmoods/ui');
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test.each([
  ['a name', { name: 'My app' }, 'My app'],
  ['children', { children: 'My app' }, 'My app'],
  ['a name and children', { name: 'Other', children: 'My app' }, 'My app'],
  ['the library name', { name: '@devmoods/ui' }, '@devmoods/ui'],
  ['an empty name', { name: null }, ''],
])('<Logo /> with %s shows only that, without the mark', (_, props, text) => {
  const { container } = render(<Logo {...props} />);

  expect(container.querySelector('svg')).not.toBeInTheDocument();
  expect(container.textContent).toBe(text);
});

test('<Logo /> keeps your own name as normal text, with no gap in a word', () => {
  render(
    <Logo>
      dev<b>moods</b>
    </Logo>,
  );
  const logo = screen.getByText('dev');

  expect(logo).toHaveTextContent('devmoods');
  expect(getComputedStyle(logo).display).toBe('inline-block');
});

test('<Logo name size /> shows the name at that size', () => {
  render(<Logo name="My app" size={32} />);

  expect(screen.getByText('My app').style.fontSize).toBe('32px');
});

test('the mark of <Logo /> has the colors of the theme', () => {
  const theme = createTheme({ colors: { primary: '#ffe14d' } });
  const { container } = render(
    <ThemeProvider theme={theme}>
      <Logo />
    </ThemeProvider>,
  );
  const tile = container.querySelector('rect')!;
  const letter = container.querySelector('path')!;

  expect(getComputedStyle(tile).fill).toBe('rgb(255, 225, 77)');
  // Dark on a light primary color.
  expect(getComputedStyle(letter).stroke).toBe('rgb(17, 24, 39)');
});

test('the text of <Logo /> has the color of the text around it', () => {
  render(
    <a href="/" style={{ color: 'rgb(1, 2, 3)' }}>
      <Logo />
    </a>,
  );

  expect(getComputedStyle(screen.getByText('@devmoods/ui')).color).toBe(
    'rgb(1, 2, 3)',
  );
});

test('<Logo /> keeps className, style, ref and other props', () => {
  const ref = createRef<HTMLAnchorElement>();
  render(
    <Logo
      as="a"
      href="/"
      ref={ref}
      aria-label="Home"
      className="brand"
      style={{ padding: 4 }}
    />,
  );
  const logo = screen.getByRole('link', { name: 'Home' });

  expect(ref.current).toBe(logo);
  expect(logo).toHaveAttribute('href', '/');
  expect(logo).toHaveClass('brand', 'tx-fade-in');
  expect(logo.style.padding).toBe('4px');
  expect(logo.style.fontWeight).toBe('600');
});
