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

test('<Popover /> opens, closes, wraps text triggers, and supports controlled mode', async () => {
  const first = render(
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
  first.unmount();

  // Plain text children are wrapped in a button, and no heading without title.
  const second = render(<Popover content="Content">Trigger</Popover>);
  await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Content');
  expect(screen.queryByRole('heading')).toBeNull();
  second.unmount();

  // Controlled open/onOpenChange.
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

  test('focuses dialog on touch, first field on keyboard/mouse, and respects autoFocus', async () => {
    const user = userEvent.setup();

    // 1. Touch focuses the dialog container, not the first field; Tab enters.
    const touchRender = render(
      <Popover title="Settings" content={<input aria-label="Name" />}>
        <button>Open</button>
      </Popover>,
    );
    await tap(user, screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    await waitFor(() => expect(dialog).toHaveFocus());
    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveFocus();

    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await tap(user, screen.getByRole('button', { name: 'Open' }));
    const again = await screen.findByRole('dialog', { name: 'Settings' });
    await waitFor(() => expect(again).toHaveFocus());
    touchRender.unmount();

    // 2. Keyboard and mouse focus the first field (even after a prior tap).
    for (const input of ['keyboard', 'mouse'] as const) {
      const { unmount } = render(
        <Popover title="Settings" content={<input aria-label="Name" />}>
          <button>Open</button>
        </Popover>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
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
      await waitFor(() => expect(field, `opened by ${input}`).toHaveFocus());
      await user.keyboard('abc');
      expect(field, `typing after ${input}`).toHaveValue('abc');
      unmount();
    }

    // 3. A field with autoFocus keeps focus for both touch and keyboard opens.
    for (const input of ['touch', 'keyboard'] as const) {
      const { unmount } = render(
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
      await waitFor(() =>
        expect(field, `autoFocus with ${input}`).toHaveFocus(),
      );
      await user.keyboard('abc');
      expect(field, `autoFocus typing with ${input}`).toHaveValue('abc');
      unmount();
    }
  });

  test('a tap does not stick to a later controlled open regardless of how it closed', async () => {
    const user = userEvent.setup();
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

    for (const close of ['Escape', 'a tap on the button'] as const) {
      const { unmount } = render(<Controlled />);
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
      await waitFor(() => expect(field, `closed by ${close}`).toHaveFocus());
      await user.keyboard('abc');
      expect(field, `typing after ${close}`).toHaveValue('abc');
      unmount();
    }
  });

  test('without a title, trigger aria-labelledby, aria-label, or text names the popover and keeps trigger id', async () => {
    const user = userEvent.setup();
    render(
      <>
        <span id="filters-label">Filters</span>
        <Popover content={<input aria-label="Name" />}>
          <button aria-labelledby="filters-label">⚙</button>
        </Popover>
        <Popover content={<input aria-label="Other" />}>
          <button aria-label="Sort">⇅</button>
        </Popover>
        <Popover content="Text">
          <button id="own-id">Help</button>
        </Popover>
      </>,
    );

    await tap(user, screen.getByRole('button', { name: 'Filters' }));
    const labelledByDialog = await screen.findByRole('dialog', {
      name: 'Filters',
    });
    await waitFor(() => expect(labelledByDialog).toHaveFocus());
    await user.keyboard('{Escape}');

    await tap(user, screen.getByRole('button', { name: 'Sort' }));
    const ariaLabelDialog = await screen.findByRole('dialog', { name: 'Sort' });
    await waitFor(() => expect(ariaLabelDialog).toHaveFocus());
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

  test('portals outside Panel with tab order, and stacks inside Modal without becoming inert', async () => {
    const user = userEvent.setup();
    const first = render(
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

    // Tab moves from the popover to what comes after its button and closes it.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    first.unmount();

    // Inside a Modal: in modal's portal (not inert, not fixed), Escape closes only popover.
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
    const modalField = screen.getByRole('textbox', { name: 'Speed unit' });
    await waitFor(() => expect(modalField).toHaveFocus());
    expect(popover.closest('[inert]')).toBeNull();
    expect(popover.parentElement).not.toHaveStyle({ position: 'fixed' });
    await user.keyboard('km/h');
    expect(modalField).toHaveValue('km/h');

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Calculator' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  test('inside a form, submits fields, keeps submitter order, and inherits disabled fieldset', async () => {
    const user = userEvent.setup();

    // 1. Form submission includes popover fields and uses fixed positioning.
    const onSubmit = vi.fn((event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      return Object.fromEntries(new FormData(event.currentTarget));
    });
    const first = render(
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
    expect(popover.parentElement).toHaveStyle({ position: 'fixed' });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith({ goal: '3:30:00', unit: 'km/h' });
    first.unmount();

    // 2. Enter in a field uses the first submit button in the popover.
    const onSubmitter = vi.fn((event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      return (event.nativeEvent as SubmitEvent).submitter?.textContent;
    });
    const second = render(
      <form onSubmit={onSubmitter}>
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
    await user.keyboard('km/h{Enter}');
    expect(onSubmitter).toHaveBeenCalledTimes(1);
    expect(onSubmitter).toHaveReturnedWith('Apply settings');
    second.unmount();

    // 3. Disabling an enclosing fieldset while open disables popover fields.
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
    const fieldsetField = await screen.findByRole('textbox', { name: 'Unit' });
    const form = screen.getByTestId('form') as HTMLFormElement;
    expect(Object.fromEntries(new FormData(form))).toEqual({ unit: 'km/h' });

    act(() => screen.getByRole('button', { name: 'Save' }).click());
    expect(fieldsetField).toBeDisabled();
    expect(Object.fromEntries(new FormData(form))).toEqual({});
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

  test('a field preventing Escape keeps the popover open on the page and in a <dialog>, without blocking requestClose', async () => {
    const user = userEvent.setup();

    for (const where of ['on the page', 'in a <dialog>'] as const) {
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
      const { unmount } = render(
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
      expect(
        screen.getByRole('dialog', { name: 'Settings' }),
        `kept open (${where})`,
      ).toBeVisible();
      expect(input, `kept focus (${where})`).toHaveFocus();

      await user.keyboard('{Escape}');
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
      );
      expect(native?.closed ?? [false, false], `dialog (${where})`).toEqual([
        false,
        false,
      ]);
      unmount();
    }

    // An Escape taken by a field does not block a later requestClose() on the dialog.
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

    await user.keyboard('{Escape}');
    expect(native.closed).toEqual([false]);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    expect(native.requestClose()).toBe(true);
  });

  test('in a <dialog>, popover and nested menu use fixed positioning and each Escape closes one layer', async () => {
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
    const popover = await screen.findByRole('dialog', { name: 'Settings' });
    expect(screen.getByTestId('native')).toContainElement(popover);
    expect(popover.parentElement).toHaveStyle({ position: 'fixed' });

    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');
    expect(screen.getByTestId('native')).toContainElement(menu);
    expect(menu.parentElement).toHaveStyle({ position: 'fixed' });

    // The first Escape closes the menu, the second the popover. Neither closes <dialog>.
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

  test('copies ThemeScope variables and colorScheme without layout styles, and sets none outside a scope', async () => {
    const user = userEvent.setup();
    const first = render(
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
    // Variables and color-scheme set in the scope's style win; layout styles are not copied.
    expect(dialog.style.getPropertyValue('--colors-border')).toBe('#ff0000');
    expect(dialog.style.colorScheme).toBe('light');
    expect(dialog).toHaveClass('custom');
    expect(dialog.style.padding).toBe('');
    first.unmount();

    render(
      <Popover title="Settings" content="Content">
        <button>Open</button>
      </Popover>,
    );
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const unscoped = await screen.findByRole('dialog', { name: 'Settings' });
    expect(unscoped.style.getPropertyValue('--colors-surface')).toBe('');
  });
});
