import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { Popover } from './Popover';

test('<Popover /> opens and closes', async () => {
  render(
    <Popover title="Title" content="Popover content" arrow className="custom">
      <button>Open</button>
    </Popover>,
  );

  expect(screen.queryByText('Popover content')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Open' }));

  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('Popover content');
  expect(dialog).toHaveClass('custom');
  expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument();

  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByText('Popover content')).toBeNull());
});

test('<Popover /> wraps text children in a button', async () => {
  render(<Popover content="Content">Trigger</Popover>);

  await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));

  expect(await screen.findByRole('dialog')).toHaveTextContent('Content');
  expect(screen.queryByRole('heading')).toBeNull();
});

test('<Popover /> controlled', async () => {
  const onOpenChange = vi.fn();

  function Controlled() {
    const [open, setOpen] = useState(false);
    return (
      <Popover
        open={open}
        onOpenChange={(value) => {
          onOpenChange(value);
          setOpen(value);
        }}
        content={<button onClick={() => setOpen(false)}>Close</button>}
      >
        <button>Open</button>
      </Popover>
    );
  }

  render(<Controlled />);

  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(onOpenChange).toHaveBeenCalledWith(true);

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
