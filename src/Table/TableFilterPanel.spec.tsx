import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { TableFilterPanel } from './TableFilterPanel';

test('<TableFilterPanel /> shows the filters in a popover', async () => {
  render(
    <TableFilterPanel filterCount={2}>
      <label>
        <input type="checkbox" /> Expensive only
      </label>
    </TableFilterPanel>,
  );

  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.queryByText('Expensive only')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Filters' }));

  const dialog = await screen.findByRole('dialog');

  expect(dialog).toHaveTextContent('Expensive only');
  expect(screen.getByRole('heading', { name: 'Filters' })).toBeInTheDocument();
});

test('<TableFilterPanel /> hides the count when there are no filters', () => {
  render(<TableFilterPanel>Filters</TableFilterPanel>);

  expect(screen.queryByText('0')).toBeNull();
});
