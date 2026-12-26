import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState, type CSSProperties, type SyntheticEvent } from 'react';
import { onTestFinished } from 'vitest';

import { DropdownMenu } from './DropdownMenu';
import { Modal } from './Modal';
import { Panel } from './Panel';
import { Popover } from './Popover';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

test('a zero title names the popover', async () => {
  const user = userEvent.setup();
  render(
    <Popover title={0} content="Results">
      Open
    </Popover>,
  );

  await user.click(screen.getByText('Open'));

  expect(await screen.findByRole('dialog')).toHaveAccessibleName('0');
});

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

    // Escape closes only the popover. The <dialog> stays open.
    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false]);

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );

    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();

    // With the popover closed, Escape closes the <dialog>.
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false, true]);
  });

  test('inside a form, its fields are submitted with the form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      return Object.fromEntries(new FormData(event.currentTarget));
    });
    render(
      <form onSubmit={onSubmit} data-testid="form">
        <Panel>
          <input name="goal" defaultValue="3:30:00" aria-label="Goal" />
          <Popover
            title="Settings"
            content={
              <>
                <input name="unit" defaultValue="km/h" aria-label="Unit" />
                <button type="submit">Save</button>
              </>
            }
          >
            <button type="button">Open</button>
          </Popover>
        </Panel>
      </form>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });

    expect(screen.getByTestId('form')).toContainElement(popover);
    // Fixed, so the Panel's overflow hidden does not cut it off.
    expect(popover.parentElement).toHaveStyle({ position: 'fixed' });

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith({ goal: '3:30:00', unit: 'km/h' });
  });

  test('in a web component inside a form, it is in a portal, as the form does not own it', async () => {
    const user = userEvent.setup();
    const form = document.createElement('form');
    const host = document.createElement('div');
    form.append(host);
    document.body.append(form);
    onTestFinished(() => form.remove());
    const container = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(container);
    render(
      <Popover title="Settings" content="Content">
        <button>Open</button>
      </Popover>,
      { container },
    );

    await user.click(within(container).getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });

    // A Panel-like host with overflow hidden would cut it off in place.
    expect(form).not.toContainElement(popover);
  });

  test('inside a form, Enter in a field uses the first submit button in the popover', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      return (event.nativeEvent as SubmitEvent).submitter?.textContent;
    });
    render(
      <form onSubmit={onSubmit}>
        <Popover
          title="Settings"
          content={
            <>
              <input name="unit" aria-label="Unit" />
              <button type="submit">Apply settings</button>
            </>
          }
        >
          <button type="button">Open</button>
        </Popover>
        <button type="submit">Publish</button>
      </form>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const field = await screen.findByRole('textbox', { name: 'Unit' });
    await waitFor(() => expect(field).toHaveFocus());
    // In place, so the buttons keep their order in the form.
    await user.keyboard('km/h{Enter}');

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith('Apply settings');
  });

  test('inside a form, a fieldset disabled while it is open disables its fields', async () => {
    const user = userEvent.setup();
    function Saving() {
      const [saving, setSaving] = useState(false);
      return (
        <form data-testid="form">
          <fieldset disabled={saving}>
            <Popover
              title="Settings"
              content={
                <input name="unit" defaultValue="km/h" aria-label="Unit" />
              }
            >
              <button type="button">Open</button>
            </Popover>
          </fieldset>
          <button type="button" onClick={() => setSaving(true)}>
            Save
          </button>
        </form>
      );
    }
    render(<Saving />);

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const field = await screen.findByRole('textbox', { name: 'Unit' });
    const form = screen.getByTestId('form') as HTMLFormElement;

    expect(Object.fromEntries(new FormData(form))).toEqual({ unit: 'km/h' });

    act(() => screen.getByRole('button', { name: 'Save' }).click());

    expect(field).toBeDisabled();
    expect(Object.fromEntries(new FormData(form))).toEqual({});
  });

  test('keeps the language of the section its button is in', async () => {
    const user = userEvent.setup();
    render(
      <div lang="nb">
        <section lang="en">
          <Popover title="Settings" content="Content">
            <button>Open</button>
          </Popover>
        </section>
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });

    expect(popover.closest('[lang]')).toHaveAttribute('lang', 'en');
  });

  test('inside an element opened with showPopover(), it goes into it', async () => {
    const user = userEvent.setup();
    render(
      // jsdom has no showPopover(), and hides the element without it.
      <div popover="manual" data-testid="native" style={{ display: 'block' }}>
        <Popover title="Settings" content="Content">
          <button>Open</button>
        </Popover>
      </div>,
    );

    const native = screen.getByTestId('native');
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Settings' });

    expect(native).toContainElement(popover);
  });

  test.each(['on the page', 'in a <dialog>'])(
    'a field can keep the popover open on Escape (%s)',
    async (where) => {
      const user = userEvent.setup();
      // Like a field that cancels an edit on the first Escape.
      let editing = true;
      const field = (
        <input
          aria-label="Name"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && editing) {
              editing = false;
              event.preventDefault();
            }
          }}
        />
      );
      const popover = (
        <Popover title="Settings" content={field}>
          <button>Open</button>
        </Popover>
      );
      render(
        where === 'in a <dialog>' ? (
          <dialog open data-testid="native">
            {popover}
          </dialog>
        ) : (
          popover
        ),
      );

      await user.click(screen.getByRole('button', { name: 'Open' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });
      await waitFor(() => expect(input).toHaveFocus());
      const native =
        where === 'in a <dialog>'
          ? watchDialogEscape(screen.getByTestId('native'))
          : null;

      await user.keyboard('{Escape}');

      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeVisible();
      expect(input).toHaveFocus();

      await user.keyboard('{Escape}');
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
      );

      // The field took the first Escape, the popover the second. The
      // <dialog> around it stays open on both.
      expect(native?.closed ?? [false, false]).toEqual([false, false]);
    },
  );

  test('in a <dialog>, a menu in the popover is fixed, and each Escape closes one', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Popover
          title="Settings"
          content={
            <DropdownMenu items={[{ label: 'Edit', action: () => {} }]} />
          }
        >
          <button>Open</button>
        </Popover>
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');

    // In the popover's portal, in the dialog. Fixed, or the dialog's own
    // overflow cuts it off.
    expect(screen.getByTestId('native')).toContainElement(menu);
    expect(menu.parentElement).toHaveStyle({ position: 'fixed' });

    // The first Escape closes the menu, the second the popover. Neither
    // closes the <dialog>.
    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeVisible();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );

    expect(native.closed).toEqual([false, false]);
  });

  test('in a <dialog>, an Escape a field took does not stop a later close', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Popover
          title="Settings"
          content={
            <input
              aria-label="Name"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                }
              }}
            />
          }
        >
          <button>Open</button>
        </Popover>
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const input = await screen.findByRole('textbox', { name: 'Name' });
    await waitFor(() => expect(input).toHaveFocus());
    const native = watchDialogEscape(screen.getByTestId('native'));

    // The field takes Escape, and the popover is closed with its button.
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false]);

    await user.click(screen.getByRole('button', { name: 'Open' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );

    // A close button that calls requestClose() closes the dialog at once.
    expect(native.requestClose()).toBe(true);
  });

  test('keeps the colors of a ThemeScope', async () => {
    const user = userEvent.setup();
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
        style={
          {
            padding: 8,
            '--colors-border': '#ff0000',
            colorScheme: 'light',
          } as CSSProperties
        }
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
    // Variables and color-scheme set in the scope's style win, like they
    // do on the scope. Other styles, like padding, are not copied.
    expect(dialog.style.getPropertyValue('--colors-border')).toBe('#ff0000');
    expect(dialog.style.colorScheme).toBe('light');
    expect(dialog).toHaveClass('custom');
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
