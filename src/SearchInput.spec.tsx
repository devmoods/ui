import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { SearchInput, type SearchInputProps } from './SearchInput';

test('custom startAdornment replaces the default search icon', () => {
  render(
    <SearchInput
      startAdornment={<span data-testid="custom-adornment">Custom</span>}
    />,
  );

  const customAdornment = screen.getByTestId('custom-adornment');

  expect(customAdornment).toBeInTheDocument();
  expect(customAdornment.parentElement?.querySelector('svg')).toBeNull();
});

function StatefulSearch(props: Partial<SearchInputProps>) {
  const [value, setValue] = useState('');
  return (
    <SearchInput
      aria-label="Search"
      value={value}
      onChange={(e) => setValue(e.currentTarget.value)}
      {...props}
    />
  );
}

test('the clear button empties the field', async () => {
  const user = userEvent.setup();
  render(<StatefulSearch />);
  const input = screen.getByRole('searchbox');
  const clear = screen.getByRole('button');

  expect(clear).toHaveStyle({ opacity: '0' });

  await user.type(input, 'kiwi');
  expect(input).toHaveValue('kiwi');
  expect(clear).toHaveStyle({ opacity: '1' });

  await user.click(clear);
  expect(input).toHaveValue('');
});

test('Escape empties the field and calls onKeyDown', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  const ref = createRef<HTMLInputElement>();
  render(<StatefulSearch onKeyDown={onKeyDown} ref={ref} />);
  const input = screen.getByRole('searchbox');

  // Other keys than Escape do not empty the field.
  await user.type(input, 'kiwi');
  expect(input).toHaveValue('kiwi');
  expect(onKeyDown).toHaveBeenCalledTimes(4);

  await user.keyboard('{Escape}');
  expect(input).toHaveValue('');
  expect(onKeyDown).toHaveBeenCalledTimes(5);
  expect(ref.current).toBe(input);
});

test('the clear button is hidden without a value', () => {
  render(<SearchInput aria-label="Search" />);

  expect(screen.getByRole('button')).toHaveStyle({ opacity: '0' });
});
