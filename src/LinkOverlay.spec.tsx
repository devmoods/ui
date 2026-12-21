import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LinkOverlay } from './LinkOverlay';

test('<LinkOverlay /> is a link by default', () => {
  render(
    <LinkOverlay href="/a" className="custom">
      Go
    </LinkOverlay>,
  );

  const link = screen.getByRole('link', { name: 'Go' });

  expect(link).toHaveAttribute('href', '/a');
  expect(link).toHaveAttribute('data-link-overlay');
  expect(link).toHaveClass('custom');
});

test('<LinkOverlay as="button" /> can be a button', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(
    <LinkOverlay as="button" type="button" onClick={onClick}>
      Open
    </LinkOverlay>,
  );

  await user.click(screen.getByRole('button', { name: 'Open' }));

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<LinkOverlay as="button" /> does not submit a form', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((e: React.SubmitEvent) => e.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <LinkOverlay as="button">Open</LinkOverlay>
      <LinkOverlay as="button" type="submit">
        Send
      </LinkOverlay>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Open' }));

  expect(onSubmit).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Send' }));

  expect(onSubmit).toHaveBeenCalledTimes(1);
});
