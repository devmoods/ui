import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Logo } from './Logo';

test('<Logo /> shows the library name', () => {
  render(<Logo />);

  expect(screen.getByText('@devmoods/ui')).toBeInTheDocument();
});

test('<Logo name size /> shows the name at that size', () => {
  render(<Logo name="My app" size={32} />);

  expect(screen.getByText('My app').style.fontSize).toBe('32px');
});

test('<Logo /> uses theme colors that work in dark mode', () => {
  render(<Logo />);
  const logo = screen.getByText('@devmoods/ui');

  expect(logo.style.background).toBe('var(--colors-gray-80)');
  expect(logo.style.color).toBe('var(--colors-surface)');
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
