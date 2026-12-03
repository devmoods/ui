import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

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

test('<Combobox /> shows a new list of suggestions at once', async () => {
  const { rerender } = render(
    <Combobox suggestions={['apple']} onChange={() => {}} value="a" />,
  );
  await userEvent.click(screen.getByRole('combobox'));
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain(
    'apple',
  );

  rerender(
    <Combobox
      suggestions={['apple', 'avocado']}
      onChange={() => {}}
      value="a"
    />,
  );

  expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain(
    'avocado',
  );
  // Let Ariakit finish the update it starts after the new list.
  await act(async () => {});
});

test('<Combobox /> loads suggestions from a function', async () => {
  const suggestions = vi.fn(async (search: string) =>
    ['kiwi', 'kale'].filter((x) => x.startsWith(search)),
  );
  render(<Combobox suggestions={suggestions} onChange={() => {}} value="ki" />);
  await userEvent.click(screen.getByRole('combobox'));

  expect(
    await screen.findByRole('option', { name: 'kiwi' }),
  ).toBeInTheDocument();
  expect(suggestions).toHaveBeenCalledWith('ki', expect.anything());
});

test('<Combobox /> calls onChange when the user types', async () => {
  const onChange = vi.fn();
  render(<Combobox suggestions={[]} onChange={onChange} value="" />);

  await userEvent.type(screen.getByRole('combobox'), 'k');

  expect(onChange).toHaveBeenCalledWith('k');
});

test('<Combobox /> shows at most 50 suggestions', async () => {
  const suggestions = Array.from({ length: 3000 }, (_, i) => `Item ${i}`);
  render(<Combobox suggestions={suggestions} onChange={() => {}} value="" />);

  await userEvent.click(screen.getByRole('combobox'));

  expect(screen.getAllByRole('option')).toHaveLength(50);
  expect(
    screen.getByText('2950 more. Type to narrow the list.'),
  ).toBeInTheDocument();
});

test('<Combobox /> takes a label, hint and error like other fields', async () => {
  render(
    <Combobox
      suggestions={['Oslo']}
      onChange={() => {}}
      value=""
      label="City"
      hint="Where you live"
      error="Choose a city"
    />,
  );

  const combobox = await screen.findByRole('combobox', { name: 'City' });
  expect(combobox).toHaveAccessibleDescription('Where you live Choose a city');
  expect(combobox).toBeInvalid();
});

test('<Combobox /> uses your own input from children', async () => {
  const user = userEvent.setup();
  render(
    <Combobox suggestions={['Oslo']} onChange={() => {}} value="">
      <input aria-label="City" />
    </Combobox>,
  );

  await user.click(screen.getByRole('combobox', { name: 'City' }));

  expect(await screen.findByRole('option', { name: 'Oslo' })).toBeVisible();
});

test('<Combobox /> places the list at the input box, not at the label', async () => {
  const user = userEvent.setup();
  render(
    <Combobox
      suggestions={['Oslo']}
      onChange={() => {}}
      value=""
      label="City"
      error="Choose a city"
    />,
  );
  const combobox = screen.getByRole('combobox', { name: 'City' });
  const inputBox = vi.spyOn(combobox.parentElement!, 'getBoundingClientRect');

  await user.click(combobox);
  await screen.findByRole('option', { name: 'Oslo' });

  expect(inputBox).toHaveBeenCalled();
});

test('<Combobox /> Escape first closes the list, then clears the text', async () => {
  const user = userEvent.setup();
  function Stateful() {
    const [value, setValue] = useState('');
    return (
      <Combobox
        label="Fruit"
        suggestions={['kiwi', 'kale']}
        value={value}
        onChange={setValue}
      />
    );
  }
  render(<Stateful />);
  const input = screen.getByRole('combobox', { name: 'Fruit' });

  await user.type(input, 'k');
  expect(await screen.findByRole('listbox')).toBeInTheDocument();
  // Browsers clear a search field on Escape unless the default is prevented.
  const prevented: boolean[] = [];
  input.addEventListener('keydown', (e) => prevented.push(e.defaultPrevented));

  await user.keyboard('{Escape}');
  expect(prevented).toEqual([true]);
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  expect(input).toHaveValue('k');

  await user.keyboard('{Escape}');
  await waitFor(() => expect(input).toHaveValue(''));
  expect(prevented).toEqual([true, false]);
});

describe('<Combobox /> keeps focus in the default input', () => {
  // jsdom has no layout. Ariakit only moves focus to elements that take up
  // room on the screen.
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function Stateful({ onChange }: { onChange?: (value: string) => void }) {
    const [value, setValue] = useState('');
    return (
      <Combobox
        label="Fruit"
        suggestions={['apple', 'apricot']}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }

  test('after arrow keys, so typing still works', async () => {
    const user = userEvent.setup();
    render(<Stateful />);
    const input = screen.getByRole('combobox', { name: 'Fruit' });

    await user.type(input, 'ap');
    await screen.findByRole('option', { name: 'apple' });
    await user.keyboard('{ArrowDown}');

    expect(input).toHaveFocus();
    await waitFor(() =>
      expect(input).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'apple' }).id,
      ),
    );

    await user.keyboard('r');
    expect(input).toHaveValue('apr');
  });

  test('after picking an option with the pointer', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: 'Fruit' });

    await user.type(input, 'ap');
    await user.click(await screen.findByRole('option', { name: 'apricot' }));

    expect(onChange).toHaveBeenLastCalledWith('apricot');
    expect(input).toHaveFocus();
  });
});
