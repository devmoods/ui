import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { renderToString } from 'react-dom/server';

import { Modal } from './Modal';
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

test('shows an endAdornment after the clear button', () => {
  render(
    <SearchInput
      aria-label="Search"
      defaultValue="abc"
      endAdornment={<kbd>⌘K</kbd>}
    />,
  );

  const hint = screen.getByText('⌘K');
  const clear = screen.getByRole('button', { name: 'Clear search' });

  expect(clear.compareDocumentPosition(hint)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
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

  expect(
    screen.queryByRole('button', { name: 'Clear search' }),
  ).not.toBeInTheDocument();

  await user.type(input, 'kiwi');

  expect(input).toHaveValue('kiwi');

  const clear = screen.getByRole('button', { name: 'Clear search' });

  await user.click(clear);

  expect(input).toHaveValue('');
  // Focus goes back to the field, so the user can type a new query.
  expect(input).toHaveFocus();
});

test('the clear button can be reached with Tab and has hidden icons', async () => {
  const user = userEvent.setup();
  const { container } = render(<StatefulSearch />);
  const input = screen.getByRole('searchbox');

  // Without a value, Tab skips the hidden clear button.
  await user.tab();

  expect(input).toHaveFocus();

  await user.tab();

  expect(document.body).toHaveFocus();

  await user.click(input);
  await user.keyboard('kiwi');
  await user.tab();
  const clear = screen.getByRole('button', { name: 'Clear search' });

  expect(clear).toHaveFocus();

  await user.keyboard('{Enter}');

  expect(input).toHaveValue('');
  expect(input).toHaveFocus();

  for (const svg of container.querySelectorAll('svg')) {
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  }
});

test('the clear button is disabled when the field is disabled', () => {
  render(<SearchInput aria-label="Search" value="kiwi" disabled />);

  expect(screen.getByRole('button', { name: 'Clear search' })).toBeDisabled();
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

test.each([{ isComposing: true }, { keyCode: 229 }])(
  'Escape of an input method keeps the text: %o',
  (composing) => {
    render(<StatefulSearch />);
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'にほん' } });

    fireEvent.keyDown(input, { key: 'Escape', ...composing });

    expect(input).toHaveValue('にほん');
  },
);

test('the clear button is hidden without a value', () => {
  render(<SearchInput aria-label="Search" />);

  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('Escape does not empty the field when onKeyDown prevents it', async () => {
  const user = userEvent.setup();
  const seen: string[] = [];
  const onKeyDown = vi.fn((e: React.KeyboardEvent<HTMLInputElement>) => {
    seen.push(e.currentTarget.value);
    if (e.key === 'Escape') {
      e.preventDefault();
    }
  });
  render(<StatefulSearch onKeyDown={onKeyDown} />);
  const input = screen.getByRole('searchbox');

  await user.type(input, 'kiwi');
  await user.keyboard('{Escape}');

  expect(input).toHaveValue('kiwi');
  expect(onKeyDown).toHaveBeenCalledTimes(5);
  // The user's handler runs before the field is cleared.
  expect(seen.at(-1)).toBe('kiwi');
});

test('a read-only field can not be cleared', async () => {
  const user = userEvent.setup();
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

describe('without value', () => {
  test('the clear button shows while there is text, and empties the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchInput aria-label="Search" onChange={onChange} />);
    const input = screen.getByRole('searchbox');

    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    await user.type(input, 'kiwi');

    expect(onChange).toHaveBeenCalledTimes(4);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('with defaultValue, the clear button shows at once', () => {
    render(<SearchInput aria-label="Search" defaultValue="kiwi" />);

    expect(
      screen.getByRole('button', { name: 'Clear search' }),
    ).toBeInTheDocument();
  });

  test('the clear button follows a form reset', async () => {
    const user = userEvent.setup();
    render(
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
  });

  test('a reset of another form keeps the clear button', async () => {
    const user = userEvent.setup();
    render(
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
  });

  test('a canceled form reset keeps the clear button', async () => {
    const user = userEvent.setup();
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
});

test('value null counts as no value', async () => {
  const user = userEvent.setup();
  const consoleError = vi.spyOn(console, 'error');
  render(
    <SearchInput aria-label="Search" value={null as unknown as undefined} />,
  );

  await user.type(screen.getByRole('searchbox'), 'kiwi');

  expect(
    screen.getByRole('button', { name: 'Clear search' }),
  ).toBeInTheDocument();
  // No React warning about `null` on the input.
  expect(consoleError).not.toHaveBeenCalled();

  consoleError.mockRestore();
});

test('in a Modal, Escape first clears the text, then closes the Modal', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  render(
    <Modal title="Find" onDismiss={onDismiss}>
      <StatefulSearch />
    </Modal>,
  );
  const input = await screen.findByRole('searchbox');

  await user.type(input, 'kiwi');
  await user.keyboard('{Escape}');

  expect(input).toHaveValue('');
  expect(onDismiss).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');

  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('<SearchInput multiline /> clears the textarea without throwing', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<SearchInput aria-label="Notes" multiline onChange={onChange} />);
  const textarea = screen.getByRole('textbox', { name: 'Notes' });

  await user.type(textarea, 'hello');
  await user.click(screen.getByRole('button', { name: 'Clear search' }));

  expect(textarea).toHaveValue('');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: '' }),
    }),
  );
});

test('text typed before hydration can be cleared', async () => {
  const user = userEvent.setup();
  const element = <SearchInput aria-label="Search" />;
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  container.querySelector('input')!.value = 'kiwi';
  document.body.append(container);
  render(element, { container, hydrate: true });

  await user.click(screen.getByRole('button', { name: 'Clear search' }));

  expect(screen.getByRole('searchbox')).toHaveValue('');

  container.remove();
});
