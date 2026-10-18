import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { HamburgerButton } from './HamburgerButton';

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
  render(<HamburgerButton {...({} as any)} />);

  expect(screen.getByRole('button')).toHaveAttribute('data-open', 'false');
});
