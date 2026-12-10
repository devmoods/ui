import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DropdownMenu } from './DropdownMenu';
import { Modal } from './Modal';
import { Panel } from './Panel';

function nextFrames(count: number): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      count > 1 ? resolve(nextFrames(count - 1)) : resolve(),
    ),
  );
}

test('<DropdownMenu /> opens, renders separators, icons, intent, and disabled items, and runs actions', async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  const onArchive = vi.fn();
  const onDelete = vi.fn();
  render(
    <DropdownMenu
      items={[
        { label: 'Edit', action: onEdit },
        { label: '', separator: true },
        { label: 'No action' },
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
  expect(await screen.findByRole('menu')).toBeVisible();
  expect(screen.getByRole('separator')).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'No action' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  const archive = screen.getByRole('menuitem', { name: 'Archive' });
  expect(archive).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByTestId('archive-icon').parentElement).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  expect(archive).toHaveStyle({ pointerEvents: 'none' });
  expect(onArchive).not.toHaveBeenCalled();

  const remove = screen.getByRole('menuitem', { name: 'Delete' });
  expect(remove).toHaveAttribute('data-intent', 'danger');

  await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
  expect(onEdit).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole('button', { name: 'Menu' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('<DropdownMenu /> configures trigger with label, arrow={false}, and buttonProps', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <DropdownMenu label="Options" arrow={false} items={[]} />,
  );

  expect(
    screen.getByRole('button', { name: 'Options' }).querySelector('svg'),
  ).toBeNull();
  unmount();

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

  test('portals outside Panel and form, and works with the keyboard', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const { unmount } = render(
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
    unmount();

    // Inside a form, it is still in a portal (menu items are not form fields).
    render(
      <div lang="nb">
        <form data-testid="form" lang="en">
          <DropdownMenu items={[{ label: 'Edit', action: () => {} }]} />
        </form>
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const formMenu = await screen.findByRole('menu');
    expect(screen.getByTestId('form')).not.toContainElement(formMenu);
    expect(formMenu.parentElement).not.toHaveStyle({ position: 'fixed' });
    expect(formMenu.closest('[lang]')).toHaveAttribute('lang', 'en');
  });

  test('stacks inside a Modal and uses fixed positioning inside a native <dialog>', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const onEdit = vi.fn();
    const { unmount } = render(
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

    // Wait for Ariakit's last focus move before reopening.
    await act(() => nextFrames(2));
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
    unmount();

    // Inside a native <dialog>, fixed positioning prevents overflow clipping.
    render(
      <dialog open data-testid="native">
        <DropdownMenu items={[{ label: 'Edit', action: onEdit }]} />
      </dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const dialogMenu = await screen.findByRole('menu');
    expect(screen.getByTestId('native')).toContainElement(dialogMenu);
    expect(dialogMenu.parentElement).toHaveStyle({ position: 'fixed' });
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(2);
  });
});
