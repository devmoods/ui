import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DropdownMenu } from './DropdownMenu';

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
