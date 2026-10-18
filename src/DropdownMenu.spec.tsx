import { fireEvent, render, screen } from '@testing-library/react';

import { DropdownMenu } from './DropdownMenu';

test('<DropdownMenu /> opens and runs the action of an item', async () => {
  const onEdit = vi.fn();
  render(
    <DropdownMenu
      items={[
        { label: 'Edit', action: onEdit, selected: true },
        { label: '', separator: true },
        { label: 'Delete' },
      ]}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
  expect(await screen.findByRole('menu')).toBeVisible();
  expect(screen.getByRole('separator')).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
  expect(onEdit).toHaveBeenCalledTimes(1);
});

test('<DropdownMenu label arrow={false} /> shows only the label', () => {
  render(<DropdownMenu label="Options" arrow={false} items={[]} />);

  const button = screen.getByRole('button', { name: 'Options' });
  expect(button.querySelector('svg')).toBeNull();
});
