import { fireEvent, render, screen } from '@testing-library/react';

import { HamburgerButton } from './HamburgerButton';

test('<HamburgerButton /> shows if it is open and handles clicks', () => {
  const onClick = vi.fn();
  render(
    <HamburgerButton
      open
      aria-label="Menu"
      className="custom"
      onClick={onClick}
    />,
  );

  const button = screen.getByRole('button', { name: 'Menu' });
  expect(button).toHaveAttribute('type', 'button');
  expect(button).toHaveAttribute('data-open', 'true');
  expect(button).toHaveClass('custom');

  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<HamburgerButton /> is closed when open is left out', () => {
  render(<HamburgerButton {...({} as any)} />);

  expect(screen.getByRole('button')).toHaveAttribute('data-open', 'false');
});
