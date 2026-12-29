import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { HamburgerButton, type HamburgerButtonProps } from './HamburgerButton';

test('<HamburgerButton /> shows if it is open and handles clicks', async () => {
  const user = userEvent.setup();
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

  await user.click(button);

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<HamburgerButton /> is closed when open is left out', () => {
  render(<HamburgerButton {...({} as HamburgerButtonProps)} />);

  expect(screen.getByRole('button')).toHaveAttribute('data-open', 'false');
});

test('<HamburgerButton /> has a name and tells if it is open', () => {
  const { rerender } = render(<HamburgerButton open={false} />);

  const button = screen.getByRole('button', { name: 'Menu' });

  expect(button).toHaveAttribute('aria-expanded', 'false');

  rerender(<HamburgerButton open />);

  expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('<HamburgerButton /> uses aria-labelledby when it is given', () => {
  render(
    <>
      <span id="nav-title">Navigation</span>
      <HamburgerButton open={false} aria-labelledby="nav-title" />
    </>,
  );

  expect(
    screen.getByRole('button', { name: 'Navigation' }),
  ).not.toHaveAttribute('aria-label');
});

test('<HamburgerButton /> has only phrasing content and takes button props', () => {
  render(<HamburgerButton open={false} type="submit" disabled />);

  const button = screen.getByRole('button');

  expect(button).toHaveAttribute('type', 'submit');
  expect(button).toBeDisabled();
  expect(button.querySelector('div')).toBeNull();
});
