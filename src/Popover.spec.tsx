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

test('<Popover /> focuses itself when it opens, not the first field', async () => {
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  Element.prototype.scrollIntoView = vi.fn();
  const user = userEvent.setup();
  render(
    <Popover title="Settings" content={<input aria-label="Name" />}>
      <button>Open</button>
    </Popover>,
  );

  await user.click(screen.getByRole('button', { name: 'Open' }));
  const dialog = await screen.findByRole('dialog', { name: 'Settings' });

  // On a phone, focus in a field opens the keyboard or a picker.
  await waitFor(() => expect(dialog).toHaveFocus());
  expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveFocus();

  // Tab moves into the content.
  await user.tab();
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();

  // The same when it opens again.
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(screen.getByRole('button', { name: 'Open' }));
  const again = await screen.findByRole('dialog', { name: 'Settings' });
  await waitFor(() => expect(again).toHaveFocus());
});
