import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { SearchInput, type SearchInputProps } from './SearchInput';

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

test('the clear button appears when non-empty, empties on click or Enter, restores focus, and hides icons', async () => {
  const user = userEvent.setup();
  const { container } = render(<StatefulSearch />);
  const input = screen.getByRole('searchbox');

  expect(
    screen.queryByRole('button', { name: 'Clear search' }),
  ).not.toBeInTheDocument();

  // Without a value, Tab skips the hidden clear button.
  await user.tab();
  expect(input).toHaveFocus();
  await user.tab();
  expect(document.body).toHaveFocus();

  await user.click(input);
  await user.keyboard('kiwi');
  expect(input).toHaveValue('kiwi');
  const clear = screen.getByRole('button', { name: 'Clear search' });

  await user.click(clear);
  expect(input).toHaveValue('');
  // Focus goes back to the field, so the user can type a new query.
  expect(input).toHaveFocus();

  await user.keyboard('kiwi');
  await user.tab();
  expect(screen.getByRole('button', { name: 'Clear search' })).toHaveFocus();

  await user.keyboard('{Enter}');
  expect(input).toHaveValue('');
  expect(input).toHaveFocus();

  for (const svg of container.querySelectorAll('svg')) {
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  }
});

test('the clear button is disabled when disabled and hidden when readOnly', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <SearchInput aria-label="Search" value="kiwi" disabled />,
  );
  expect(screen.getByRole('button', { name: 'Clear search' })).toBeDisabled();
  unmount();

  const onChange = vi.fn();
  render(
    <SearchInput
      aria-label="Search"
      value="kiwi"
      readOnly
      onChange={onChange}
    />,
  );
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  await user.click(screen.getByRole('searchbox'));
  await user.keyboard('{Escape}');
  expect(onChange).not.toHaveBeenCalled();
});

test('Escape empties the field after user onKeyDown runs, unless defaultPrevented', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  const { unmount } = render(<StatefulSearch onKeyDown={onKeyDown} />);
  const input = screen.getByRole('searchbox');

  // Other keys than Escape do not empty the field.
  await user.type(input, 'kiwi');
  expect(input).toHaveValue('kiwi');
  expect(onKeyDown).toHaveBeenCalledTimes(4);

  await user.keyboard('{Escape}');
  expect(input).toHaveValue('');
  expect(onKeyDown).toHaveBeenCalledTimes(5);
  unmount();

  const seen: string[] = [];
  const preventedOnKeyDown = vi.fn(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      seen.push(e.currentTarget.value);
      if (e.key === 'Escape') {
        e.preventDefault();
      }
    },
  );
  render(<StatefulSearch onKeyDown={preventedOnKeyDown} />);
  const secondInput = screen.getByRole('searchbox');

  await user.type(secondInput, 'kiwi');
  await user.keyboard('{Escape}');
  expect(secondInput).toHaveValue('kiwi');
  expect(preventedOnKeyDown).toHaveBeenCalledTimes(5);
  // The user's handler runs before the field is cleared.
  expect(seen.at(-1)).toBe('kiwi');
});

test('tracks uncontrolled value, defaultValue, and null value without React warnings', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { unmount } = render(
    <SearchInput aria-label="Search" onChange={onChange} />,
  );
  const input = screen.getByRole('searchbox');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();

  await user.type(input, 'kiwi');
  expect(onChange).toHaveBeenCalledTimes(4);
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(input).toHaveValue('');
  expect(input).toHaveFocus();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  unmount();

  const { unmount: unmountDefault } = render(
    <SearchInput aria-label="Search" defaultValue="kiwi" />,
  );
  expect(
    screen.getByRole('button', { name: 'Clear search' }),
  ).toBeInTheDocument();
  unmountDefault();

  const consoleError = vi.spyOn(console, 'error');
  onTestFinished(() => consoleError.mockRestore());
  render(
    <SearchInput aria-label="Search" value={null as unknown as undefined} />,
  );
  await user.type(screen.getByRole('searchbox'), 'kiwi');
  expect(
    screen.getByRole('button', { name: 'Clear search' }),
  ).toBeInTheDocument();
  // No React warning about `null` on the input.
  expect(consoleError).not.toHaveBeenCalled();
});

test('updates clear button only on an uncanceled reset of its own form', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <form>
      <SearchInput aria-label="Search" />
      <button type="reset">Reset</button>
    </form>,
  );
  const input = screen.getByRole('searchbox');
  await user.type(input, 'kiwi');
  expect(screen.getByRole('button', { name: 'Clear search' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'Clear search' }),
    ).not.toBeInTheDocument(),
  );
  expect(input).toHaveValue('');
  unmount();

  const { unmount: unmountOtherForm } = render(
    <>
      <form>
        <SearchInput aria-label="Search" />
      </form>
      <form>
        <button type="reset">Reset</button>
      </form>
    </>,
  );
  await user.type(screen.getByRole('searchbox'), 'kiwi');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await new Promise((resolve) => setTimeout(resolve));
  expect(
    screen.getByRole('button', { name: 'Clear search' }),
  ).toBeInTheDocument();
  unmountOtherForm();

  render(
    <form onReset={(e) => e.preventDefault()}>
      <SearchInput aria-label="Search" />
      <button type="reset">Reset</button>
    </form>,
  );
  await user.type(screen.getByRole('searchbox'), 'kiwi');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await new Promise((resolve) => setTimeout(resolve));
  expect(
    screen.getByRole('button', { name: 'Clear search' }),
  ).toBeInTheDocument();
});
