import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { Modal } from './Modal';
import { Panel } from './Panel';
import { Popover } from './Popover';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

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

describe('<Popover /> focus on open', () => {
  beforeEach(() => {
    // jsdom has no layout, and Ariakit only moves focus to what is visible.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function tap(user: ReturnType<typeof userEvent.setup>, el: Element) {
    await user.pointer([
      { keys: '[TouchA]', target: el },
      { keys: '[/TouchA]', target: el },
    ]);
  }

  test('opened by touch, it focuses itself, not the first field', async () => {
    const user = userEvent.setup();
    render(
      <Popover title="Settings" content={<input aria-label="Name" />}>
        <button>Open</button>
      </Popover>,
    );

    await tap(user, screen.getByRole('button', { name: 'Open' }));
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
    await tap(user, screen.getByRole('button', { name: 'Open' }));
    const again = await screen.findByRole('dialog', { name: 'Settings' });
    await waitFor(() => expect(again).toHaveFocus());
  });

  test.each(['keyboard', 'mouse'])(
    'opened with the %s, it focuses the first field',
    async (input) => {
      const user = userEvent.setup();
      render(
        <Popover title="Settings" content={<input aria-label="Name" />}>
          <button>Open</button>
        </Popover>,
      );

      const trigger = screen.getByRole('button', { name: 'Open' });
      // A tap first, so the last way it was opened does not stick.
      await tap(user, trigger);
      await screen.findByRole('dialog');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      if (input === 'keyboard') {
        trigger.focus();
        await user.keyboard('{Enter}');
      } else {
        await user.click(trigger);
      }
      const field = await screen.findByRole('textbox', { name: 'Name' });
      await waitFor(() => expect(field).toHaveFocus());

      await user.keyboard('abc');
      expect(field).toHaveValue('abc');
    },
  );

  test.each(['touch', 'keyboard'])(
    'opened by %s, a field with autoFocus keeps focus',
    async (input) => {
      const user = userEvent.setup();
      render(
        <Popover
          title="Search"
          content={
            <>
              <button>Clear</button>
              <input aria-label="Query" autoFocus />
            </>
          }
        >
          <button>Open</button>
        </Popover>,
      );

      const trigger = screen.getByRole('button', { name: 'Open' });
      if (input === 'touch') {
        await tap(user, trigger);
      } else {
        trigger.focus();
        await user.keyboard('{Enter}');
      }
      const field = await screen.findByRole('textbox', { name: 'Query' });
      await waitFor(() => expect(field).toHaveFocus());

      await user.keyboard('abc');
      expect(field).toHaveValue('abc');
    },
  );

  test.each(['Escape', 'a tap on the button'])(
    'a tap does not stick to a later controlled open (closed by %s)',
    async (close) => {
      function Controlled() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <Popover
              title="Search"
              open={open}
              onOpenChange={setOpen}
              content={<input aria-label="Query" />}
            >
              <button>Open</button>
            </Popover>
            <button onClick={() => setOpen(true)}>Search</button>
          </>
        );
      }
      const user = userEvent.setup();
      render(<Controlled />);

      const trigger = screen.getByRole('button', { name: 'Open' });
      await tap(user, trigger);
      await screen.findByRole('dialog', { name: 'Search' });
      if (close === 'Escape') {
        await user.keyboard('{Escape}');
      } else {
        await tap(user, trigger);
      }
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      // Not with Tab: a key press on the popover's button resets it.
      act(() => screen.getByRole('button', { name: 'Search' }).focus());
      await user.keyboard('{Enter}');
      const field = await screen.findByRole('textbox', { name: 'Query' });
      await waitFor(() => expect(field).toHaveFocus());
      await user.keyboard('abc');
      expect(field).toHaveValue('abc');
    },
  );

  test('without a title, a button labelled by another element names the popover', async () => {
    const user = userEvent.setup();
    render(
      <>
        <span id="filters-label">Filters</span>
        <Popover content={<input aria-label="Name" />}>
          <button aria-labelledby="filters-label">⚙</button>
        </Popover>
      </>,
    );

    await tap(user, screen.getByRole('button', { name: 'Filters' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filters' });
    await waitFor(() => expect(dialog).toHaveFocus());
  });

  test('without a title, the button names the popover', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Popover content={<input aria-label="Name" />}>
          <button aria-label="Filters">⚙</button>
        </Popover>
        <Popover content="Text">
          <button id="own-id">Help</button>
        </Popover>
      </>,
    );

    await tap(user, screen.getByRole('button', { name: 'Filters' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filters' });
    await waitFor(() => expect(dialog).toHaveFocus());

    // The button keeps its own id.
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Help' }));
    expect(await screen.findByRole('dialog', { name: 'Help' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Help' })).toHaveAttribute(
      'id',
      'own-id',
    );
  });
});

describe('<Popover /> in a portal', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('is not inside a Panel, so its overflow hidden does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <Panel data-testid="panel">
        <Popover content={<input aria-label="Speed unit" />}>
          <button aria-label="Settings">⚙</button>
        </Popover>
        <button>Next</button>
      </Panel>,
    );

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(screen.getByTestId('panel')).not.toContainElement(dialog);
    const field = screen.getByRole('textbox', { name: 'Speed unit' });
    await waitFor(() => expect(field).toHaveFocus());

    // Tab goes on from the popover to what comes after its button.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // Escape closes it and gives focus back to the button.
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Speed unit' })).toHaveFocus(),
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus();
  });

  test('works inside a Modal, and Escape closes only the popover', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Calculator" onDismiss={onDismiss}>
        <Popover title="Settings" content={<input aria-label="Speed unit" />}>
          <button>Open</button>
        </Popover>
      </Modal>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });
    const field = screen.getByRole('textbox', { name: 'Speed unit' });
    await waitFor(() => expect(field).toHaveFocus());
    // In the modal's portal, so the modal does not make it inert.
    expect(popover.closest('[inert]')).toBeNull();
    expect(popover.parentElement).not.toHaveStyle({ position: 'fixed' });
    await user.keyboard('km/h');
    expect(field).toHaveValue('km/h');

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Calculator' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  test('inside a native <dialog>, it goes into the dialog', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Popover title="Settings" content={<input aria-label="Speed unit" />}>
          <button>Open</button>
        </Popover>
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });
    // A modal <dialog> makes the rest of the page inert, and is drawn above
    // it. Fixed, so the dialog's own overflow does not cut it off.
    expect(screen.getByTestId('native')).toContainElement(popover);
    expect(popover.parentElement).toHaveStyle({ position: 'fixed' });
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Speed unit' })).toHaveFocus(),
    );

    // Escape closes only the popover. The default is prevented, so the
    // browser does not close the <dialog> as well.
    const keys: KeyboardEvent[] = [];
    const onKeyDown = (event: KeyboardEvent) => keys.push(event);
    window.addEventListener('keydown', onKeyDown, true);
    await user.keyboard('{Escape}');
    window.removeEventListener('keydown', onKeyDown, true);
    expect(keys[0].defaultPrevented).toBe(true);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  test('keeps the colors of a ThemeScope', async () => {
    const user = userEvent.setup();
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
        style={{ padding: 8 }}
      >
        <Popover title="Settings" content="Content" className="custom">
          <button>Open</button>
        </Popover>
      </ThemeScope>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(screen.getByTestId('scope')).not.toContainElement(dialog);
    expect(dialog.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(dialog.style.colorScheme).toBe('dark');
    expect(dialog).toHaveClass('custom');
    // The scope's own style is not copied.
    expect(dialog.style.padding).toBe('');
  });

  test('outside a ThemeScope it sets no theme of its own', async () => {
    const user = userEvent.setup();
    render(
      <Popover title="Settings" content="Content">
        <button>Open</button>
      </Popover>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(dialog.style.getPropertyValue('--colors-surface')).toBe('');
  });
});
