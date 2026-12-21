import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DropdownMenu } from './DropdownMenu';
import { Modal } from './Modal';
import { Panel } from './Panel';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

test('<DropdownMenu /> opens and runs the action of an item', async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(
    <DropdownMenu
      items={[
        { label: 'Edit', action: onEdit },
        { label: '', separator: true },
        { label: 'Delete' },
      ]}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Menu' }));

  expect(await screen.findByRole('menu')).toBeVisible();
  expect(screen.getByRole('separator')).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  await user.click(screen.getByRole('menuitem', { name: 'Edit' }));

  expect(onEdit).toHaveBeenCalledTimes(1);
});

test('<DropdownMenu label arrow={false} /> shows only the label', () => {
  render(<DropdownMenu label="Options" arrow={false} items={[]} />);

  const button = screen.getByRole('button', { name: 'Options' });

  expect(button.querySelector('svg')).toBeNull();
});

test('<DropdownMenu buttonProps /> passes ARIA and other props to the button', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(
    <DropdownMenu
      label="…"
      arrow={false}
      buttonProps={{
        'aria-label': 'Actions for invoice 1043',
        size: 's',
        variant: 'text',
        className: 'custom',
        style: { color: 'red' },
        onClick,
      }}
      items={[{ label: 'Edit', action: () => {} }]}
    />,
  );

  const button = screen.getByRole('button', {
    name: 'Actions for invoice 1043',
  });

  expect(button).toHaveClass('custom');
  expect(button.className).toMatch(/size-s/);
  expect(button.style.color).toBe('red');

  await user.click(button);

  expect(onClick).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('menu')).toBeVisible();
});

test('<DropdownMenu buttonProps /> takes the icons of a Button', () => {
  const error = vi.spyOn(console, 'error');
  render(
    <>
      <DropdownMenu
        label="Sort"
        buttonProps={{
          startIcon: <svg data-testid="start" />,
          endIcon: <svg data-testid="end" />,
        }}
        items={[]}
      />
      <DropdownMenu
        label="More"
        buttonProps={{ icon: <svg data-testid="icon" />, 'aria-label': 'More' }}
        items={[]}
      />
    </>,
  );

  const sort = screen.getByRole('button', { name: 'Sort' });

  expect(sort).toContainElement(screen.getByTestId('start'));
  expect(sort).toContainElement(screen.getByTestId('end'));
  expect(sort).not.toHaveAttribute('startIcon');

  const more = screen.getByRole('button', { name: 'More' });

  expect(more).toContainElement(screen.getByTestId('icon'));
  expect(more.className).toMatch(/iconOnly/);
  // React warns about props it does not know on a DOM element.
  expect(error).not.toHaveBeenCalled();

  error.mockRestore();
});

test('<DropdownMenu buttonProps={{ isPending }} /> keeps focus and does not open', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <DropdownMenu
      label="Export"
      items={[{ label: 'CSV', action: () => {} }]}
    />,
  );
  const button = screen.getByRole('button', { name: 'Export' });
  await user.tab();

  expect(button).toHaveFocus();

  rerender(
    <DropdownMenu
      label="Export"
      buttonProps={{ isPending: true }}
      items={[{ label: 'CSV', action: () => {} }]}
    />,
  );

  expect(button).toHaveAttribute('data-state', 'pending');
  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).toHaveFocus();

  await user.click(button);
  await user.keyboard('{Enter}{ArrowDown}');

  expect(screen.queryByRole('menu')).toBeNull();
});

test('<DropdownMenu /> items take intent, icon and disabled', async () => {
  const user = userEvent.setup();
  const onArchive = vi.fn();
  const onDelete = vi.fn();
  render(
    <DropdownMenu
      items={[
        {
          label: 'Archive',
          action: onArchive,
          disabled: true,
          icon: <svg data-testid="archive-icon" />,
        },
        { label: 'Delete', action: onDelete, intent: 'danger' },
      ]}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Menu' }));
  const archive = await screen.findByRole('menuitem', { name: 'Archive' });

  expect(archive).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByTestId('archive-icon').parentElement).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  expect(archive).toHaveStyle({ pointerEvents: 'none' });
  expect(onArchive).not.toHaveBeenCalled();

  const remove = screen.getByRole('menuitem', { name: 'Delete' });

  expect(remove).toHaveAttribute('data-intent', 'danger');

  await user.click(remove);

  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('<DropdownMenu /> tells screen readers which items are selected', async () => {
  const user = userEvent.setup();
  const onSort = vi.fn();
  render(
    <DropdownMenu
      label="Sort"
      items={[
        { label: 'Name', action: () => onSort('name'), selected: true },
        { label: 'Date', action: () => onSort('date'), selected: false },
        { label: '', separator: true },
        { label: 'Reset', action: () => onSort(null) },
      ]}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Sort' }));
  const name = await screen.findByRole('menuitemcheckbox', { name: 'Name' });

  expect(name).toHaveAttribute('aria-checked', 'true');
  expect(name.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

  const date = screen.getByRole('menuitemcheckbox', { name: 'Date' });

  expect(date).toHaveAttribute('aria-checked', 'false');
  expect(date.querySelector('svg')).toBeNull();

  // A plain action has no checked state.
  const reset = screen.getByRole('menuitem', { name: 'Reset' });

  expect(reset).not.toHaveAttribute('aria-checked');

  // Choosing an item runs its action and closes the menu, like any item.
  await user.click(date);

  expect(onSort).toHaveBeenCalledWith('date');

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});

test('<DropdownMenu /> reads one choice of many as radio items', async () => {
  const user = userEvent.setup();
  render(
    <DropdownMenu
      label="Size"
      items={[
        { label: 'Small', action: () => {}, selected: false, type: 'radio' },
        { label: 'Large', action: () => {}, selected: true, type: 'radio' },
      ]}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Size' }));
  const large = await screen.findByRole('menuitemradio', { name: 'Large' });

  expect(large).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByRole('menuitemradio', { name: 'Small' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  expect(screen.queryByRole('menuitemcheckbox')).toBeNull();
});

test('<DropdownMenu /> puts the open menu outside its parent, so overflow does not cut it off', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <div style={{ overflow: 'hidden' }}>
      <DropdownMenu items={[{ label: 'Edit', action: () => {} }]} />
    </div>,
  );

  await user.click(screen.getByRole('button', { name: 'Menu' }));
  const menu = await screen.findByRole('menu');

  expect(container).not.toContainElement(menu);

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});

function nextFrames(count: number): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      count > 1 ? resolve(nextFrames(count - 1)) : resolve(),
    ),
  );
}

describe('<DropdownMenu /> in a portal', () => {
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

  test('is not inside a Panel, and works with the keyboard', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <Panel data-testid="panel">
        <DropdownMenu
          items={[
            { label: 'Edit', action: () => {} },
            { label: 'Delete', action: onDelete },
          ]}
        />
      </Panel>,
    );

    const button = screen.getByRole('button', { name: 'Menu' });
    button.focus();
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu');

    expect(screen.getByTestId('panel')).not.toContainElement(menu);

    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus(),
    );
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();

    // Escape closes it and gives focus back to the button.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    expect(button).toHaveFocus();

    // Ariakit moves focus back to the button once more in a later frame.
    // A key press before that frame opens the menu, and then that focus
    // move closes it again. No person is that fast, so wait for it.
    await act(() => nextFrames(2));
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveFocus(),
    );
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onDelete).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  test('works inside a Modal, and Escape closes only the menu', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const onEdit = vi.fn();
    render(
      <Modal title="Route" onDismiss={onDismiss}>
        <DropdownMenu items={[{ label: 'Edit', action: onEdit }]} />
      </Modal>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');

    // In the modal's portal, so the modal does not make it inert.
    expect(menu.closest('[inert]')).toBeNull();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Route' })).toBeVisible();

    // See the Panel test: wait for Ariakit's last focus move.
    await act(() => nextFrames(2));
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('inside a native <dialog>, it goes into the dialog', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <dialog open data-testid="native">
        <DropdownMenu items={[{ label: 'Edit', action: onEdit }]} />
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');

    expect(screen.getByTestId('native')).toContainElement(menu);
    expect(menu.parentElement).toHaveStyle({ position: 'fixed' });

    // Escape closes only the menu. The <dialog> stays open.
    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false]);

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();

    // With the menu closed, Escape closes the <dialog>.
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false, true]);

    await act(() => nextFrames(2));
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  test('inside a form, it is still in a portal, so overflow does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <div lang="nb">
        <form data-testid="form" lang="en">
          <DropdownMenu items={[{ label: 'Edit', action: () => {} }]} />
        </form>
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');

    // Menu items are not form fields, so the menu does not need the form.
    expect(screen.getByTestId('form')).not.toContainElement(menu);
    expect(menu.parentElement).not.toHaveStyle({ position: 'fixed' });
    // It keeps the language of the section its button is in.
    expect(menu.closest('[lang]')).toHaveAttribute('lang', 'en');
  });

  test('keeps the colors of a ThemeScope', async () => {
    const user = userEvent.setup();
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
      >
        <DropdownMenu items={[{ label: 'Edit', action: () => {} }]} />
      </ThemeScope>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('menu');

    expect(screen.getByTestId('scope')).not.toContainElement(menu);
    expect(menu.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(menu.style.colorScheme).toBe('dark');
  });
});

test('<DropdownMenu buttonProps={{ disabled }} /> has a disabled button', () => {
  render(
    <DropdownMenu
      label="Export"
      buttonProps={{ disabled: true }}
      items={[{ label: 'CSV', action: () => {} }]}
    />,
  );

  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
});

test('<DropdownMenu /> stays open after an item with keepOpen', async () => {
  const user = userEvent.setup();
  const onToggle = vi.fn();
  const onEdit = vi.fn();
  render(
    <DropdownMenu
      items={[
        { label: 'Wrap', selected: true, keepOpen: true, action: onToggle },
        { label: 'Edit', action: onEdit },
      ]}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Menu' }));
  await user.click(
    await screen.findByRole('menuitemcheckbox', { name: 'Wrap' }),
  );

  expect(onToggle).toHaveBeenCalledTimes(1);

  // Ariakit hides a menu after the click, not at once.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(screen.getByRole('menu')).toBeVisible();

  await user.keyboard('{Enter}');

  expect(onToggle).toHaveBeenCalledTimes(2);

  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(screen.getByRole('menu')).toBeVisible();

  await user.click(screen.getByRole('menuitem', { name: 'Edit' }));

  expect(onEdit).toHaveBeenCalledTimes(1);

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});
