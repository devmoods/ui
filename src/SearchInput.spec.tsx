import { fireEvent, render, screen } from '@testing-library/react';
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

test('the clear button empties the field', () => {
  render(<StatefulSearch />);
  const input = screen.getByRole('searchbox');
  const clear = screen.getByRole('button');

  expect(clear).toHaveStyle({ opacity: '0' });

  fireEvent.change(input, { target: { value: 'kiwi' } });
  expect(input).toHaveValue('kiwi');
  expect(clear).toHaveStyle({ opacity: '1' });

  fireEvent.click(clear);
  expect(input).toHaveValue('');
});

test('Escape empties the field and calls onKeyDown', () => {
  const onKeyDown = vi.fn();
  const ref = createRef<HTMLInputElement>();
  render(<StatefulSearch onKeyDown={onKeyDown} ref={ref} />);
  const input = screen.getByRole('searchbox');

  fireEvent.change(input, { target: { value: 'kiwi' } });
  fireEvent.keyDown(input, { key: 'a' });
  expect(input).toHaveValue('kiwi');

  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toHaveValue('');
  expect(onKeyDown).toHaveBeenCalledTimes(2);
  expect(ref.current).toBe(input);
});

test('the clear button is hidden without a value', () => {
  render(<SearchInput aria-label="Search" />);

  expect(screen.getByRole('button')).toHaveStyle({ opacity: '0' });
});
