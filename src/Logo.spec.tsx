import { render, screen } from '@testing-library/react';

import { Logo } from './Logo';

test('<Logo /> shows the library name', () => {
  render(<Logo />);

  expect(screen.getByText('@devmoods/ui')).toBeInTheDocument();
});

test('<Logo name size /> shows the name at that size', () => {
  render(<Logo name="My app" size={32} />);

  expect(screen.getByText('My app').style.fontSize).toBe('32px');
});
