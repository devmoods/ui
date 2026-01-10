import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Combobox } from './Combobox';

test('<Combobox />', async () => {
  const suggestions = ['foo', 'bar', 'baz'];
  const onChange = vi.fn();
  const value = 'foo';

  render(
    <Combobox
      suggestions={suggestions}
      onChange={onChange}
      value={value}
      placeholder="Search"
    />,
  );

  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

  const combobox = await screen.findByRole('combobox');

  await userEvent.click(combobox);

  expect(screen.queryByRole('listbox')).toBeInTheDocument();
});
