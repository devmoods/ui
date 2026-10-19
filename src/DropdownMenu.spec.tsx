import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DropdownMenu } from './DropdownMenu';

test('<DropdownMenu /> opens and runs the action of an item', async () => {
  const user = userEvent.setup();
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
