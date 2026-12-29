import {
  act,
  fireEvent,
  getConfig,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { onTestFinished } from 'vitest';

import { Modal } from './Modal';
import { Panel } from './Panel';
import {
  Picker,
  type PickerLoadOptions,
  type PickerOption,
  type PickerProps,
} from './Picker';
import { Popover } from './Popover';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';
import { Tooltip } from './Tooltip';

// jsdom has no layout. Ariakit only moves focus to elements that take up
// room on the screen.
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
    () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
  );
});

const fruits: PickerOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry', disabled: true },
  { value: 'date', label: 'Date' },
];

const many = (count: number): PickerOption[] =>
  Array.from({ length: count }, (_, index) => ({
    value: `v${index + 1}`,
    label: `Item ${index + 1}`,
  }));

function renderPicker(props: Partial<PickerProps> = {}) {
  const user = userEvent.setup();
  const result = render(
    <Picker
      label="Fruit"
      sheet={false}
      {...(props as PickerProps)}
      options={props.options ?? fruits}
    />,
  );
  const field = screen.getByRole('combobox', { name: 'Fruit' });
  return { user, field, ...result };
}

const listbox = () => screen.findByRole('listbox');
const option = (name: string) => screen.getByRole('option', { name });

test('chooses an option with the mouse and gives focus back', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({ onChange });

  expect(field).toHaveTextContent('Choose');

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Banana' }),
  );

  expect(onChange).toHaveBeenCalledWith('banana');
  expect(field).toHaveTextContent('Banana');

  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  await waitFor(() => expect(field).toHaveFocus());
});

test('chooses with the keyboard, and Escape closes without a change', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({ onChange, defaultValue: 'apple' });

  act(() => field.focus());
  await user.keyboard('{ArrowDown}');
  await listbox();
  await waitFor(() =>
    expect(option('Apple')).toHaveAttribute('data-active-item'),
  );
  // The disabled Cherry is skipped.
  await user.keyboard('{ArrowDown}{ArrowDown}');

  expect(option('Date')).toHaveAttribute('data-active-item');

  await user.keyboard('{Enter}');

  expect(onChange).toHaveBeenLastCalledWith('date');
  expect(field).toHaveTextContent('Date');

  await user.keyboard('{Enter}');
  await listbox();
  await user.keyboard('{ArrowUp}{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  expect(field).toHaveTextContent('Date');
  expect(onChange).toHaveBeenCalledTimes(1);

  await waitFor(() => expect(field).toHaveFocus());
});

test('choosing the chosen option again is no change', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({ onChange, defaultValue: 'apple' });

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Apple' }),
  );
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  expect(onChange).not.toHaveBeenCalled();
});

test('a disabled option can not be chosen', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({ onChange });

  await user.click(field);
  await listbox();

  expect(option('Cherry')).toHaveAttribute('aria-disabled', 'true');

  // It can not be clicked: Ariakit sets pointer-events: none on it.
  fireEvent.click(option('Cherry'));

  expect(onChange).not.toHaveBeenCalled();
});

test('searches the options, and the search is empty when it opens again', async () => {
  const { user, field } = renderPicker({ searchable: true });

  await user.click(field);
  const search = await screen.findByRole('combobox', { name: 'Search' });
  await waitFor(() => expect(search).toHaveFocus());
  await user.type(search, 'AN');
  await waitFor(() =>
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Banana',
    ]),
  );

  await user.clear(search);
  await user.type(search, 'xyz');

  expect(await screen.findByText('No matches')).toBeInTheDocument();
  expect(screen.queryAllByRole('option')).toHaveLength(0);

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  await user.click(field);
  await listbox();

  expect(screen.getByRole('combobox', { name: 'Search' })).toHaveValue('');
  expect(screen.getAllByRole('option')).toHaveLength(4);
});

test('search ignores accents, and shows the labels as they are', async () => {
  const { user, field } = renderPicker({
    searchable: true,
    options: [
      { value: 'malmo', label: 'Malmö' },
      { value: 'cafe', label: 'Café' },
      { value: 'tromso', label: 'Tromsø' },
    ],
  });
  await user.click(field);
  const search = await screen.findByRole('combobox', { name: 'Search' });

  await user.type(search, 'malmo');

  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Malmö',
  ]);

  await user.clear(search);
  await user.type(search, 'CAFE');

  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Café',
  ]);

  // ø is a letter of its own.
  await user.clear(search);
  await user.type(search, 'Tromso');

  expect(screen.queryAllByRole('option')).toHaveLength(0);
});

test('typing on a closed field ignores accents', async () => {
  const { user, field } = renderPicker({
    searchable: false,
    options: [
      { value: 'oslo', label: 'Oslo' },
      { value: 'alesund', label: 'Ålesund' },
    ],
  });
  act(() => field.focus());
  await user.keyboard('al');

  expect(field).toHaveTextContent('Ålesund');
});

test('shows search by itself for more than 10 options', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Picker label="Item" sheet={false} options={many(10)} />,
  );
  await user.click(screen.getByRole('combobox', { name: 'Item' }));
  await listbox();

  expect(screen.queryByRole('combobox', { name: 'Search' })).toBeNull();

  await user.keyboard('{Escape}');
  rerender(<Picker label="Item" sheet={false} options={many(11)} />);
  await user.click(screen.getByRole('combobox', { name: 'Item' }));

  expect(
    await screen.findByRole('combobox', { name: 'Search' }),
  ).toBeInTheDocument();
});

test('typing on a closed field with search opens it with the text', async () => {
  const { user, field } = renderPicker({ searchable: true });

  act(() => field.focus());
  await user.keyboard('d');
  const search = await screen.findByRole('combobox', { name: 'Search' });

  expect(search).toHaveValue('d');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Date',
  ]);
});

test('typing on a closed field without search chooses like a native select', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const options: PickerOption[] = [
    { value: 'bergen', label: 'Bergen' },
    { value: 'bodo', label: 'Bodø', disabled: true },
    { value: 'boston', label: 'Boston' },
    { value: 'oslo', label: 'Oslo' },
    { value: 'otta', label: 'Otta' },
  ];
  const onChange = vi.fn();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <Picker label="City" sheet={false} options={options} onChange={onChange} />,
  );
  const field = screen.getByRole('combobox', { name: 'City' });
  act(() => field.focus());

  await user.keyboard('b');

  expect(field).toHaveTextContent('Bergen');

  // The same letter again goes to the next one, past the disabled Bodø.
  await user.keyboard('b');

  expect(field).toHaveTextContent('Boston');

  await user.keyboard('b');

  expect(field).toHaveTextContent('Bergen');

  vi.advanceTimersByTime(1000);
  await user.keyboard('ot');

  expect(field).toHaveTextContent('Otta');
  expect(onChange).toHaveBeenLastCalledWith('otta');

  // Nothing matches, so nothing changes, and the list stays closed.
  vi.advanceTimersByTime(1000);
  onChange.mockClear();
  await user.keyboard('x');

  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByRole('listbox')).toBeNull();

  vi.useRealTimers();
});

test('typing on a closed field goes in the order the options are shown', async () => {
  const options: PickerOption[] = [
    { value: 'oslo', label: 'Oslo', group: 'Norway' },
    { value: 'oxford', label: 'Oxford', group: 'England' },
    { value: 'orkanger', label: 'Orkanger', group: 'Norway' },
  ];
  const { user, field } = renderPicker({ options });
  act(() => field.focus());

  // Shown as Oslo, Orkanger (Norway), then Oxford (England).
  await user.keyboard('o');

  expect(field).toHaveTextContent('Oslo');

  await user.keyboard('o');

  expect(field).toHaveTextContent('Orkanger');

  await user.keyboard('o');

  expect(field).toHaveTextContent('Oxford');
});

test('a space is part of a word typed on a closed field', async () => {
  const options: PickerOption[] = [
    { value: 'newark', label: 'Newark' },
    { value: 'ny', label: 'New York' },
  ];
  const { user, field } = renderPicker({ options });
  act(() => field.focus());

  await user.keyboard('new y');

  expect(field).toHaveTextContent('New York');
  expect(screen.queryByRole('listbox')).toBeNull();
});

test('a space opens the list again after typeahead expires', async () => {
  const { user, field } = renderPicker();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  onTestFinished(() => clock.mockRestore());

  act(() => field.focus());
  await user.keyboard('b');

  expect(field).toHaveTextContent('Banana');

  clock.mockReturnValue(2000);
  await user.keyboard(' ');

  expect(await listbox()).toBeVisible();
});

test('a space on a closed field without a word opens the list', async () => {
  const { user, field } = renderPicker();
  act(() => field.focus());

  await user.keyboard(' ');

  expect(await listbox()).toBeInTheDocument();
});

test('typing on a closed field does nothing with multiple and no search', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({ multiple: true, onChange });
  act(() => field.focus());

  await user.keyboard('b');

  expect(onChange).not.toHaveBeenCalled();
  expect(field).toHaveTextContent('Choose');
});

test('keys do nothing when every option is disabled', async () => {
  const { user, field } = renderPicker({
    options: fruits.map((fruit) => ({ ...fruit, disabled: true })),
  });

  await user.click(field);
  await listbox();
  await user.keyboard('{End}{Home}{PageDown}');

  expect(screen.queryByRole('option', { selected: true })).toBeNull();
  expect(
    screen
      .getAllByRole('option')
      .some((o) => o.hasAttribute('data-active-item')),
  ).toBe(false);
});

test('chooses more than one option with multiple', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({
    multiple: true,
    defaultValue: ['date'],
    onChange,
  });

  expect(field).toHaveTextContent('Date');

  await user.click(field);
  const list = await listbox();

  expect(list).toHaveAttribute('aria-multiselectable', 'true');

  await user.click(option('Apple'));

  expect(onChange).toHaveBeenLastCalledWith(['date', 'apple']);
  // The list stays open.
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  expect(option('Apple')).toHaveAttribute('aria-selected', 'true');
  expect(field).toHaveTextContent('Date, Apple');

  await user.click(option('Date'));

  expect(onChange).toHaveBeenLastCalledWith(['apple']);
  expect(field).toHaveTextContent('Apple');
});

test('keeps the search when choosing more than one', async () => {
  const { user, field } = renderPicker({ multiple: true, searchable: true });

  await user.click(field);
  const search = await screen.findByRole('combobox', { name: 'Search' });
  await user.type(search, 'a');
  await user.click(option('Banana'));

  expect(search).toHaveValue('a');
});

test('clearable clears the value and gives focus to the field', async () => {
  const onChange = vi.fn();
  const { user, field } = renderPicker({
    clearable: true,
    defaultValue: 'apple',
    onChange,
  });

  await user.click(screen.getByRole('button', { name: 'Clear' }));

  expect(onChange).toHaveBeenCalledWith(null);
  expect(field).toHaveTextContent('Choose');
  expect(field).toHaveFocus();
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

test('clearable clears all values with multiple', async () => {
  const onChange = vi.fn();
  const { user } = renderPicker({
    multiple: true,
    clearable: true,
    defaultValue: ['apple', 'date'],
    onChange,
  });

  await user.click(screen.getByRole('button', { name: 'Clear' }));

  expect(onChange).toHaveBeenCalledWith([]);
});

test('follows value when controlled', async () => {
  function Controlled() {
    const [value, setValue] = useState<string | null>('apple');
    return (
      <>
        <Picker
          label="Fruit"
          sheet={false}
          options={fruits}
          value={value}
          onChange={setValue}
        />
        <button onClick={() => setValue(null)}>Reset</button>
        <span data-testid="value">{String(value)}</span>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Controlled />);
  const field = screen.getByRole('combobox', { name: 'Fruit' });

  expect(field).toHaveTextContent('Apple');

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Date' }),
  );

  expect(screen.getByTestId('value')).toHaveTextContent('date');

  await user.click(screen.getByRole('button', { name: 'Reset' }));

  expect(field).toHaveTextContent('Choose');
});

test('a controlled value does not change without onChange', async () => {
  const { user, field } = renderPicker({ value: 'apple' });

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Date' }),
  );

  expect(field).toHaveTextContent('Apple');
});

test('shows a value that is not an option as it is', () => {
  const { field } = renderPicker({ value: 'kiwi' });

  expect(field).toHaveTextContent('kiwi');
});

test('shows the icon of the chosen option, and a placeholder', () => {
  const options = [{ value: 'no', label: 'Norway', icon: <b>NO</b> }];
  const { field, rerender } = renderPicker({
    options,
    placeholder: 'Pick a country',
  });

  expect(field).toHaveTextContent('Pick a country');
  expect(field).toHaveAttribute('data-placeholder');

  rerender(<Picker label="Fruit" options={options} value="no" />);

  expect(field).toHaveTextContent('NONorway');
  expect(field).not.toHaveAttribute('data-placeholder');
});

test('links the label, hint and error to the field', () => {
  const { field } = renderPicker({
    hint: 'Your favorite',
    error: 'Choose a fruit',
    required: true,
    'aria-describedby': 'extra',
  });

  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAttribute('aria-required', 'true');
  expect(field).toHaveAccessibleDescription('Your favorite Choose a fruit');
  expect(field.getAttribute('aria-describedby')).toContain('extra');
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a fruit');
});

test('can be named with aria-label, and two pickers have their own ids', () => {
  render(
    <>
      <Picker aria-label="First" options={fruits} />
      <Picker aria-label="Second" options={fruits} id="second" />
    </>,
  );
  const first = screen.getByRole('combobox', { name: 'First' });
  const second = screen.getByRole('combobox', { name: 'Second' });

  expect(first.id).not.toBe(second.id);
  expect(second.id).toBe('second');
});

test('passes ref, focus events, className and style', async () => {
  const ref = { current: null as HTMLButtonElement | null };
  const onFocus = vi.fn();
  const onBlur = vi.fn();
  const { container } = render(
    <Picker
      aria-label="Fruit"
      options={fruits}
      ref={ref}
      onFocus={onFocus}
      onBlur={onBlur}
      className="custom"
      style={{ maxWidth: 100 }}
      autoFocus
    />,
  );
  const field = screen.getByRole('combobox', { name: 'Fruit' });

  expect(ref.current).toBe(field);

  await waitFor(() => expect(field).toHaveFocus());

  expect(onFocus).toHaveBeenCalled();

  act(() => field.blur());

  expect(onBlur).toHaveBeenCalled();
  expect(container.querySelector('.custom')).toHaveStyle({
    maxWidth: '100px',
  });
});

test('a disabled picker can not be opened or cleared', async () => {
  const { user, field, container } = renderPicker({
    disabled: true,
    clearable: true,
    defaultValue: 'apple',
  });

  expect(field).toBeDisabled();
  expect(container.firstChild).toHaveAttribute('data-disabled', 'true');
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();

  fireEvent.click(field);
  await user.keyboard('{ArrowDown}');

  expect(screen.queryByRole('listbox')).toBeNull();
});

test('shows groups under their headings', async () => {
  const { user, field } = renderPicker({
    options: [
      { value: 'oslo', label: 'Oslo', group: 'Europe' },
      { value: 'tokyo', label: 'Tokyo', group: 'Asia' },
      { value: 'utc', label: 'UTC' },
      { value: 'berlin', label: 'Berlin', group: 'Europe' },
    ],
  });

  await user.click(field);
  await listbox();
  const europe = screen.getByRole('group', { name: 'Europe' });

  expect(
    within(europe)
      .getAllByRole('option')
      .map((o) => o.textContent),
  ).toEqual(['Oslo', 'Berlin']);
  expect(screen.getByRole('group', { name: 'Asia' })).toBeInTheDocument();
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Oslo',
    'Berlin',
    'Tokyo',
    'UTC',
  ]);
});

test('shows descriptions under the labels', async () => {
  const { user, field } = renderPicker({
    options: [{ value: 'pro', label: 'Pro', description: 'For teams' }],
  });
  await user.click(field);
  await listbox();

  expect(screen.getByRole('option', { name: /Pro/ })).toHaveTextContent(
    'ProFor teams',
  );
});

describe('in a form', () => {
  const entries = (form: HTMLFormElement) => [...new FormData(form).entries()];

  test('sends the value with the name', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Picker label="Fruit" sheet={false} name="fruit" options={fruits} />
        <Picker
          label="Fruits"
          sheet={false}
          name="fruits"
          options={fruits}
          multiple
          defaultValue={['apple', 'date']}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(entries(form)).toEqual([
      ['fruit', ''],
      ['fruits', 'apple'],
      ['fruits', 'date'],
    ]);

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Banana' }),
    );

    expect(entries(form)).toEqual([
      ['fruit', 'banana'],
      ['fruits', 'apple'],
      ['fruits', 'date'],
    ]);
  });

  test('sends a value that is not in the options', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <form data-testid="form">
        <Picker
          label="Fruit"
          sheet={false}
          name="fruit"
          required
          options={fruits}
          defaultValue="kiwi"
        />
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={fruits}
          value={['mango', 'apple']}
          onChange={() => {}}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'kiwi',
    );
    expect(form.checkValidity()).toBe(true);
    expect(entries(form)).toEqual([
      ['fruit', 'kiwi'],
      ['fruits', 'apple'],
      ['fruits', 'mango'],
    ]);

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );
    rerender(
      <form data-testid="form">
        <Picker label="Fruit" sheet={false} name="fruit" options={fruits} />
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={fruits}
          value={['apple']}
          onChange={() => {}}
        />
      </form>,
    );

    expect(entries(form)).toEqual([
      ['fruit', 'date'],
      ['fruits', 'apple'],
    ]);
    // The options of values no longer chosen are gone.
    expect(form.querySelectorAll('option')).toHaveLength(fruits.length * 2 + 1);
  });

  // Browsers leave a selected disabled option out of the form data, but it
  // still counts for `required`. jsdom sends it, so the test checks the
  // option itself.
  test('sends a chosen value whose option is disabled', () => {
    const { rerender } = render(
      <form data-testid="form">
        <Picker
          label="Fruit"
          sheet={false}
          name="fruit"
          options={fruits}
          defaultValue="cherry"
        />
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={fruits}
          value={['cherry']}
          onChange={() => {}}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const cherries = () =>
      [...form.querySelectorAll('option')].filter(
        (item) => item.value === 'cherry',
      );

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'Cherry',
    );
    expect(cherries().map((item) => item.disabled)).toEqual([false, false]);
    expect(entries(form)).toEqual([
      ['fruit', 'cherry'],
      ['fruits', 'cherry'],
    ]);

    // An option that is not chosen stays disabled, so autofill can not
    // pick it.
    rerender(
      <form data-testid="form">
        <Picker label="Fruit" sheet={false} name="fruit" options={fruits} />
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={fruits}
          value={[]}
          onChange={() => {}}
        />
      </form>,
    );

    expect(cherries().map((item) => item.disabled)).toEqual([false, true]);
  });

  test('sends a repeated value once, before and after its option comes', () => {
    const picker = (options: PickerOption[]) => (
      <form data-testid="form">
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={options}
          value={['kiwi', 'kiwi']}
          onChange={() => {}}
        />
      </form>
    );
    const { rerender } = render(picker(fruits));
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(entries(form)).toEqual([['fruits', 'kiwi']]);

    rerender(picker([...fruits, { value: 'kiwi', label: 'Kiwi' }]));

    expect(entries(form)).toEqual([['fruits', 'kiwi']]);
  });

  test('a reset sends a default value that is not in the options', () => {
    render(
      <form data-testid="form">
        <Picker
          label="Fruit"
          name="fruit"
          options={fruits}
          defaultValue="kiwi"
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    fireEvent.change(form.querySelector('select')!, {
      target: { value: 'date' },
    });

    expect(entries(form)).toEqual([['fruit', 'date']]);

    act(() => form.reset());

    expect(entries(form)).toEqual([['fruit', 'kiwi']]);
  });

  test('is invalid when required and empty, and focuses the field', () => {
    render(
      <form data-testid="form">
        <Picker label="Fruit" name="fruit" required options={fruits} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(form.checkValidity()).toBe(false);

    act(() => form.querySelector('select')!.focus());

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveFocus();
  });

  test('reset puts back the default value', async () => {
    const user = userEvent.setup();
    render(
      <form>
        <Picker
          label="Fruit"
          sheet={false}
          name="fruit"
          options={fruits}
          defaultValue="apple"
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );

    expect(field).toHaveTextContent('Date');

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Apple');
  });

  test('drops a pending reset when it unmounts', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const { unmount } = render(
      <form aria-label="Order">
        <Picker
          label="Fruit"
          sheet={false}
          name="fruit"
          options={fruits}
          defaultValue="apple"
        />
      </form>,
    );
    const form = screen.getByRole('form', { name: 'Order' }) as HTMLFormElement;
    const before = vi.getTimerCount();
    act(() => form.reset());

    expect(vi.getTimerCount()).toBe(before + 1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  test('reset puts back the default value without a name', async () => {
    const user = userEvent.setup();
    render(
      <>
        <form>
          <Picker
            label="Fruit"
            sheet={false}
            options={fruits}
            defaultValue="apple"
          />
          <button type="reset">Reset</button>
        </form>
        <form>
          <button type="reset">Reset other</button>
        </form>
      </>,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );

    // Another form is not its form.
    await user.click(screen.getByRole('button', { name: 'Reset other' }));

    expect(field).toHaveTextContent('Date');

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Apple');
  });

  test('reset of the form named with `form` puts back the default value without a name', async () => {
    const user = userEvent.setup();
    render(
      <>
        <form>
          <Picker
            label="Fruit"
            sheet={false}
            options={fruits}
            defaultValue="apple"
            form="outside"
          />
          <button type="reset">Reset inner</button>
        </form>
        <form id="outside">
          <button type="reset">Reset</button>
        </form>
      </>,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );

    // It belongs to the form named with `form`, like a native select.
    await user.click(screen.getByRole('button', { name: 'Reset inner' }));

    expect(field).toHaveTextContent('Date');

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Apple');
  });

  test('reset uses the default value as it is now', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <form>
        <Picker
          label="Fruit"
          name="fruit"
          options={fruits}
          defaultValue="apple"
        />
        <button type="reset">Reset</button>
      </form>,
    );
    rerender(
      <form>
        <Picker
          label="Fruit"
          name="fruit"
          options={fruits}
          defaultValue="date"
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    expect(field).toHaveTextContent('Apple');

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Date');
  });

  test('reset finds a form that is rendered later, and can be stopped', async () => {
    const user = userEvent.setup();
    function Page({ showForm }: { showForm: boolean }) {
      return (
        <>
          <Picker
            label="Fruit"
            name="fruit"
            form="order"
            options={fruits}
            defaultValue="apple"
            sheet={false}
          />
          {showForm && (
            <form id="order">
              <button type="reset">Reset</button>
            </form>
          )}
        </>
      );
    }
    const { rerender } = render(<Page showForm={false} />);
    rerender(<Page showForm />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );

    const form = document.getElementById('order')!;
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Date');

    form.removeEventListener('reset', stop);
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Apple');
  });

  test('reset of another form does not change the value', async () => {
    const user = userEvent.setup();
    render(
      <>
        <form>
          <Picker
            label="Fruit"
            name="fruit"
            options={fruits}
            defaultValue="apple"
          />
        </form>
        <form>
          <button type="reset">Reset</button>
        </form>
      </>,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    fireEvent.change(document.querySelector('select')!, {
      target: { value: 'date' },
    });
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Date');
  });

  // The browser puts the hidden select on its first option on reset. The
  // form must send what the field shows, also when read at once.
  test.each([
    ['an unchanged default value', { defaultValue: 'banana' }, false],
    ['a changed default value', { defaultValue: 'banana' }, true],
    ['a controlled value', { value: 'banana', onChange: () => {} }, false],
  ])('reset keeps the form value in sync with %s', async (_, props, change) => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Picker
          label="Fruit"
          sheet={false}
          name="fruit"
          required
          options={fruits}
          {...props}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    if (change) {
      await user.click(field);
      await user.click(
        within(await listbox()).getByRole('option', { name: 'Date' }),
      );

      expect(entries(form)).toEqual([['fruit', 'date']]);
    }

    let sent: [string, FormDataEntryValue][] = [];
    let valid = false;
    act(() => {
      form.reset();
      sent = entries(form);
      valid = form.checkValidity();
    });

    expect(sent).toEqual([['fruit', 'banana']]);
    expect(valid).toBe(true);

    await waitFor(() => expect(field).toHaveTextContent('Banana'));

    expect(entries(form)).toEqual([['fruit', 'banana']]);
  });

  test('reset keeps the form value of more than one in sync', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Picker
          label="Fruits"
          name="fruits"
          sheet={false}
          multiple
          options={fruits}
          defaultValue={['apple', 'date']}
        />
        <Picker
          label="Fruits too"
          name="controlled"
          multiple
          options={fruits}
          value={['banana']}
          onChange={() => {}}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    await user.click(screen.getByRole('combobox', { name: 'Fruits' }));
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Banana' }),
    );
    await user.keyboard('{Escape}');

    let sent: [string, FormDataEntryValue][] = [];
    act(() => {
      form.reset();
      sent = entries(form);
    });
    const expected = [
      ['fruits', 'apple'],
      ['fruits', 'date'],
      ['controlled', 'banana'],
    ];

    expect(sent).toEqual(expected);

    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: 'Fruits' }),
      ).toHaveTextContent('Apple, Date'),
    );

    expect(entries(form)).toEqual(expected);
  });

  test('a change right after a reset is kept', async () => {
    render(
      <form data-testid="form">
        <Picker
          label="Fruit"
          name="fruit"
          options={fruits}
          defaultValue="banana"
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const select = form.querySelector('select')!;

    act(() => {
      form.reset();
      // Filled in by the browser, in the same task.
      select.value = 'date';
      fireEvent.change(select);
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'Date',
    );
    expect(entries(form)).toEqual([['fruit', 'date']]);
  });

  test.each([
    ['a changed default value', { defaultValue: 'banana' }],
    ['a controlled value', { value: 'date', onChange: () => {} }],
  ])(
    'a reset stopped after the picker saw it leaves %s alone',
    async (_, props) => {
      render(
        <form data-testid="form">
          <Picker label="Fruit" name="fruit" options={fruits} {...props} />
        </form>,
      );
      const form = screen.getByTestId<HTMLFormElement>('form');
      const select = form.querySelector('select')!;
      fireEvent.change(select, { target: { value: 'date' } });
      const stop = (event: Event) => event.preventDefault();
      window.addEventListener('reset', stop);
      onTestFinished(() => window.removeEventListener('reset', stop));

      act(() => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

      expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
        'Date',
      );
      expect(entries(form)).toEqual([['fruit', 'date']]);
    },
  );

  test('takes a value filled in by the browser', () => {
    const onChange = vi.fn();
    const { container } = render(
      <>
        <Picker
          label="Fruit"
          autoComplete="off"
          options={fruits}
          onChange={onChange}
        />
        <Picker
          label="Fruits"
          name="fruits"
          multiple
          options={fruits}
          onChange={onChange}
        />
      </>,
    );
    const [single, multiple] = container.querySelectorAll('select');
    fireEvent.change(single!, { target: { value: 'date' } });

    expect(onChange).toHaveBeenLastCalledWith('date');
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'Date',
    );

    multiple!.options[1]!.selected = true;
    fireEvent.change(multiple!);

    expect(onChange).toHaveBeenLastCalledWith(['banana']);
  });
});

describe('with many options', () => {
  test('renders only a window of them', async () => {
    const { user, field } = renderPicker({ options: many(1000) });

    await user.click(field);
    await listbox();
    const options = screen.getAllByRole('option');

    expect(options).toHaveLength(150);
    expect(options[0]).toHaveAttribute('aria-setsize', '1000');
    expect(options[0]).toHaveAttribute('aria-posinset', '1');
  });

  test('opens with the chosen option rendered', async () => {
    const { user, field } = renderPicker({
      options: many(1000),
      defaultValue: 'v700',
    });

    await user.click(field);
    await listbox();

    expect(option('Item 700')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('option', { name: 'Item 1' })).toBeNull();
  });

  test('moves the window when scrolled near an end', async () => {
    const { user, field } = renderPicker({ options: many(1000) });
    await user.click(field);
    const list = await listbox();

    // jsdom has no layout. The list is 300px high and each option 40px.
    Object.defineProperty(list, 'scrollTop', { value: 0, writable: true });
    Object.defineProperty(list, 'clientHeight', { value: 300 });
    Object.defineProperty(list, 'scrollHeight', {
      get: () => list.querySelectorAll('[role="option"]').length * 40,
    });
    list.scrollTop = 5500;
    fireEvent.scroll(list);
    await waitFor(() => expect(option('Item 200')).toBeInTheDocument());

    expect(screen.queryByRole('option', { name: 'Item 1' })).toBeNull();

    list.scrollTop = 0;
    fireEvent.scroll(list);
    await waitFor(() => expect(option('Item 1')).toBeInTheDocument());

    // Not near an end: nothing moves.
    list.scrollTop = 2000;
    fireEvent.scroll(list);

    expect(option('Item 1')).toBeInTheDocument();
  });

  test('a fast scroll past all rendered options moves the window', async () => {
    const { user, field } = renderPicker({ options: many(1000) });
    await user.click(field);
    const list = await listbox();

    Object.defineProperty(list, 'scrollTop', { value: 0, writable: true });
    Object.defineProperty(list, 'clientHeight', { value: 300 });
    Object.defineProperty(list, 'scrollHeight', {
      get: () => list.querySelectorAll('[role="option"]').length * 40,
    });
    // Every rendered option is above the top of the list.
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 500, width: 300, height: 300 }),
    );
    list.scrollTop = 5900;
    fireEvent.scroll(list);
    await waitFor(() => expect(option('Item 200')).toBeInTheDocument());
  });

  test('Home, End, Page Up and Page Down go through all options', async () => {
    const options = many(1000);
    options[999] = { ...options[999]!, disabled: true };
    const { user, field } = renderPicker({ options, searchable: false });

    await user.click(field);
    await listbox();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{End}');
    await waitFor(() =>
      expect(option('Item 999')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{Home}');
    await waitFor(() =>
      expect(option('Item 1')).toHaveAttribute('data-active-item'),
    );
    // Without layout a page is one option.
    await user.keyboard('{PageDown}');
    await waitFor(() =>
      expect(option('Item 2')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{PageUp}');
    await waitFor(() =>
      expect(option('Item 1')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{Enter}');

    expect(field).toHaveTextContent('Item 1');
  });

  // Item 1 and Item 3 to 6 are disabled.
  const withDisabled = () =>
    many(1000).map((item, index) => ({
      ...item,
      disabled: index === 0 || (index >= 2 && index <= 5),
    }));

  test('Page Down and Page Up move past disabled options', async () => {
    const { user, field } = renderPicker({
      options: withDisabled(),
      searchable: false,
    });

    await user.click(field);
    await listbox();
    await user.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(option('Item 2')).toHaveAttribute('data-active-item'),
    );
    // Without layout a page is one option, and all in it are disabled.
    await user.keyboard('{PageDown}');
    await waitFor(() =>
      expect(option('Item 7')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{PageUp}');
    await waitFor(() =>
      expect(option('Item 2')).toHaveAttribute('data-active-item'),
    );
    // Nothing enabled above: it stays.
    await user.keyboard('{PageUp}');

    expect(option('Item 2')).toHaveAttribute('data-active-item');
  });

  test.each(['PageDown', 'PageUp'])(
    '%s without an active option goes to the first enabled one',
    async (key) => {
      const { user, field } = renderPicker({
        options: withDisabled(),
        searchable: false,
        sheet: true,
      });

      await user.click(field);
      const dialog = await screen.findByRole('dialog');
      // A keyboard user tabs to the close button of the sheet.
      act(() => within(dialog).getByRole('button', { name: 'Close' }).focus());
      await user.keyboard(`{${key}}`);
      await waitFor(() =>
        expect(option('Item 2')).toHaveAttribute('data-active-item'),
      );
    },
  );

  test('in the search field, Home and End go through all matches', async () => {
    const { user, field } = renderPicker({ options: many(1000) });

    await user.click(field);
    const search = await screen.findByRole('combobox', { name: 'Search' });
    await user.type(search, 'Item 9');
    await waitFor(() =>
      expect(option('Item 9')).toHaveAttribute('data-active-item'),
    );
    // 111 options match. The last one is not rendered yet.
    await user.keyboard('{End}');
    await waitFor(() =>
      expect(option('Item 999')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{Home}');
    await waitFor(() =>
      expect(option('Item 9')).toHaveAttribute('data-active-item'),
    );
  });
});

describe('as a sheet', () => {
  test('shows a handle and the label, and the backdrop closes it', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    await user.click(field);
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText('Fruit')).toBeInTheDocument();

    const backdrop = document.querySelector<HTMLElement>('[data-backdrop]');

    expect(backdrop).not.toBeNull();

    await user.click(backdrop!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(field).toHaveFocus());
  });

  test('closes when the header is swiped down', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet options={fruits} />);
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const dialog = await screen.findByRole('dialog');
    const header = within(dialog).getByText('Fruit').parentElement!;

    fireEvent.pointerDown(header, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 100, clientY: 250 });
    fireEvent.pointerUp(header, { pointerId: 1 });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  describe('a tap on a list that still scrolls', () => {
    // The time of the scroll events and the touches.
    let now = 1000;

    beforeEach(() => {
      now = 1000;
      const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
      return () => spy.mockRestore();
    });

    async function openSheet() {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Picker label="Fruit" sheet options={fruits} onChange={onChange} />,
      );
      await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
      const list = await listbox();
      return { user, onChange, list };
    }

    // A tap makes a click with a pointer, so its detail is 1.
    const tap = (element: HTMLElement) => {
      fireEvent.pointerDown(element, { pointerType: 'touch', isPrimary: true });
      fireEvent.pointerUp(element, { pointerType: 'touch', isPrimary: true });
      fireEvent.click(element, { detail: 1 });
    };

    test('only stops the list when it starts while the list moves', async () => {
      const { onChange, list } = await openSheet();
      // Safari can send the click to the option that was under the finger
      // when the list started to glide, far from the one the user sees.
      fireEvent.scroll(list);
      now += 50;
      tap(option('Date'));

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).toBeInTheDocument();

      // The list has stopped, so the next tap chooses.
      now += 500;
      tap(option('Date'));

      expect(onChange).toHaveBeenCalledWith('date');

      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    });

    // A scrollend while the finger is down, or after it, does not make the
    // touch a choice.
    for (const scrollEnd of ['none', 'before release', 'before click']) {
      test(`only stops the list when the list moves during the touch (scrollend: ${scrollEnd})`, async () => {
        const { onChange, list } = await openSheet();
        const date = option('Date');
        fireEvent.pointerDown(date, {
          pointerType: 'touch',
          isPrimary: true,
        });
        now += 50;
        fireEvent.scroll(list);
        if (scrollEnd === 'before release') {
          fireEvent(list, new Event('scrollend'));
        }
        fireEvent.pointerUp(date, { pointerType: 'touch', isPrimary: true });
        if (scrollEnd === 'before click') {
          fireEvent(list, new Event('scrollend'));
        }
        fireEvent.click(date, { detail: 1 });

        expect(onChange).not.toHaveBeenCalled();
      });
    }

    test('only stops the list when it moved before the scroll event comes', async () => {
      const { onChange, list } = await openSheet();
      // jsdom does not keep a scroll position.
      let scrollTop = 0;
      Object.defineProperty(list, 'scrollTop', {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = value;
        },
      });
      // WebKit can move the list and send the click to another option
      // before it sends the scroll event.
      fireEvent.pointerDown(option('Apple'), {
        pointerType: 'touch',
        isPrimary: true,
      });
      scrollTop = 300;
      fireEvent.pointerUp(option('Date'), {
        pointerType: 'touch',
        isPrimary: true,
      });
      fireEvent.click(option('Date'), { detail: 1 });

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).toBeInTheDocument();

      fireEvent.scroll(list);
      fireEvent(list, new Event('scrollend'));

      // A tap on the list that stands still chooses.
      tap(option('Date'));

      expect(onChange).toHaveBeenCalledWith('date');

      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    });

    test('only stops the list when a scrollend comes during the touch', async () => {
      const { onChange, list } = await openSheet();
      fireEvent.scroll(list);
      now += 50;
      const date = option('Date');
      fireEvent.pointerDown(date, { pointerType: 'touch', isPrimary: true });
      fireEvent(list, new Event('scrollend'));
      fireEvent.pointerUp(date, { pointerType: 'touch', isPrimary: true });
      fireEvent.click(date, { detail: 1 });

      expect(onChange).not.toHaveBeenCalled();
    });

    test('chooses with a tap after the list has stopped', async () => {
      const { onChange, list } = await openSheet();
      fireEvent.scroll(list);
      now += 500;
      tap(option('Date'));

      expect(onChange).toHaveBeenCalledWith('date');

      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    });

    test('chooses with a quick tap after scrollend', async () => {
      const { onChange, list } = await openSheet();
      // Also the scroll that puts the chosen option in the middle on open.
      fireEvent.scroll(list);
      fireEvent(list, new Event('scrollend'));
      now += 50;
      tap(option('Date'));

      expect(onChange).toHaveBeenCalledWith('date');

      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    });

    test('chooses with a mouse click right after a scroll', async () => {
      const { user, onChange, list } = await openSheet();
      fireEvent.scroll(list);
      await user.click(option('Date'));

      expect(onChange).toHaveBeenCalledWith('date');
    });

    test('chooses with the keyboard after a tap that only stopped the list', async () => {
      const { user, onChange, list } = await openSheet();
      fireEvent.scroll(list);
      // A touch that only stops the list makes no click.
      fireEvent.pointerDown(option('Apple'), {
        pointerType: 'touch',
        isPrimary: true,
      });
      fireEvent.pointerUp(option('Apple'), {
        pointerType: 'touch',
        isPrimary: true,
      });
      // Moving to an option scrolls the list too.
      fireEvent.scroll(list);
      await user.keyboard('{ArrowDown}');
      await waitFor(() =>
        expect(option('Apple')).toHaveAttribute('data-active-item'),
      );
      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledWith('apple');
    });
  });

  test('a tap does not move focus to the search field', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet searchable options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    // A real tap also focuses the field.
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    const search = await screen.findByRole('combobox', { name: 'Search' });
    await user.unhover(field);

    expect(search).not.toHaveFocus();
    expect(field).toHaveFocus();
  });

  // A tap like Safari's on iPhone: the mouse events come after the touch,
  // and the option takes focus unless the mousedown is prevented. The mouse
  // moves to the finger, so Ariakit sees it move.
  let mouseX = 0;
  const safariTap = (element: HTMLElement) => {
    fireEvent.pointerDown(element, { pointerType: 'touch', isPrimary: true });
    fireEvent.pointerUp(element, { pointerType: 'touch', isPrimary: true });
    mouseX += 10;
    fireEvent.mouseMove(element, { screenX: mouseX, screenY: 100 });
    if (fireEvent.mouseDown(element, { detail: 1 })) {
      act(() => element.focus());
    }
    fireEvent.mouseUp(element, { detail: 1 });
    fireEvent.click(element, { detail: 1 });
  };

  // Ariakit moved focus from an option on to the search field. Done in a tap
  // on an iPhone, that opened the keyboard. The sheet moved up over it, the
  // list moved, and the tap only stopped the list. Safari does not focus a
  // button on a tap, so the field may not have focus.
  for (const multiple of [false, true]) {
    for (const fieldFocus of [true, false]) {
      test(`a tap on an option does not move focus to the search field (multiple: ${multiple}, field focused: ${fieldFocus})`, async () => {
        const onChange = vi.fn();
        render(
          <Picker
            label="Fruit"
            sheet
            searchable
            multiple={multiple as false}
            options={fruits}
            // Ariakit focuses the chosen option when the list opens.
            defaultValue={(multiple ? ['apple'] : 'apple') as string}
            onChange={onChange}
          />,
        );
        const field = screen.getByRole('combobox', { name: 'Fruit' });
        const focused: Element[] = [];
        const onFocusIn = (e: Event) => focused.push(e.target as Element);
        document.addEventListener('focusin', onFocusIn);
        if (fieldFocus) {
          act(() => field.focus());
        }
        fireEvent.pointerDown(field, { pointerType: 'touch' });
        fireEvent.click(field);
        const search = await screen.findByRole('combobox', { name: 'Search' });
        await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

        safariTap(option('Date'));

        expect(onChange).toHaveBeenLastCalledWith(
          multiple ? ['apple', 'date'] : 'date',
        );

        if (multiple) {
          safariTap(option('Banana'));

          expect(onChange).toHaveBeenLastCalledWith([
            'apple',
            'date',
            'banana',
          ]);
          expect(screen.getByRole('listbox')).toBeInTheDocument();
        } else {
          await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
        }
        document.removeEventListener('focusin', onFocusIn);

        expect(focused).not.toContain(search);

        if (fieldFocus) {
          expect(field).toHaveFocus();
        }
      });
    }
  }

  // The tapped option is the active one, so the keys go on from it.
  for (const searchable of [false, true]) {
    for (const key of ['Enter', 'ArrowDown']) {
      test(`after a tap on an option, ${key} starts from it (searchable: ${searchable})`, async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Picker
            label="Fruit"
            sheet
            searchable={searchable}
            multiple
            options={fruits}
            defaultValue={['apple']}
            onChange={onChange}
          />,
        );
        const field = screen.getByRole('combobox', { name: 'Fruit' });
        act(() => field.focus());
        fireEvent.pointerDown(field, { pointerType: 'touch' });
        fireEvent.click(field);
        await listbox();
        const focused: Element[] = [];
        const onFocusIn = (e: Event) => focused.push(e.target as Element);
        document.addEventListener('focusin', onFocusIn);

        safariTap(option('Banana'));

        expect(onChange).toHaveBeenLastCalledWith(['apple', 'banana']);

        document.removeEventListener('focusin', onFocusIn);
        const search = screen.queryByRole('combobox', { name: 'Search' });
        if (search) {
          expect(focused).not.toContain(search);
        }

        // A keyboard key right after the tap. Focus is on the field, behind
        // the sheet, so the key goes on in the search field.
        await user.keyboard(`{${key}}`);

        expect(screen.getByRole('listbox')).toBeInTheDocument();

        if (search) {
          expect(search).toHaveFocus();
        }
        if (key === 'Enter') {
          // Enter toggles Banana, not Apple, and the sheet stays open.
          expect(onChange).toHaveBeenLastCalledWith(['apple']);
        } else {
          // Cherry is disabled, so the next option is Date.
          await waitFor(() =>
            expect(option('Date')).toHaveAttribute('data-active-item'),
          );
        }
      });
    }
  }

  test('typing right after a tap on an option searches with every letter', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet searchable multiple options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    await listbox();
    safariTap(option('Banana'));

    await user.keyboard('da');
    const search = screen.getByRole('combobox', { name: 'Search' });

    expect(search).toHaveFocus();
    expect(search).toHaveValue('da');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Date',
    ]);
  });

  async function openAndTap() {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet searchable multiple options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    await listbox();
    safariTap(option('Banana'));
    const search = screen.getByRole('combobox', { name: 'Search' });
    return { user, field, search };
  }

  test('a capital letter right after a tap searches with it', async () => {
    const { user, search } = await openAndTap();
    // Shift comes first, and must not take the letter's place.
    await user.keyboard('{Shift>}D{/Shift}');

    expect(search).toHaveFocus();
    expect(search).toHaveValue('D');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Date',
    ]);
  });

  test('Backspace right after a tap edits the search', async () => {
    const { user, field, search } = await openAndTap();
    await user.keyboard('ba');

    expect(search).toHaveValue('ba');

    // Focus back on the field, as after a tap without a keyboard.
    act(() => field.focus());
    safariTap(option('Banana'));

    expect(field).toHaveFocus();

    await user.keyboard('{Backspace}');

    expect(search).toHaveFocus();
    expect(search).toHaveValue('b');
  });

  test('keys the search does not use keep their own action after a tap', async () => {
    const { field, search } = await openAndTap();

    // A modifier alone keeps touch mode, so the next key still goes on.
    for (const key of ['Shift', 'CapsLock']) {
      expect(fireEvent.keyDown(field, { key })).toBe(true);
      expect(field).toHaveFocus();
    }
    for (const key of ['F5', 'ArrowLeft', 'Delete']) {
      act(() => field.focus());
      safariTap(option('Banana'));

      expect(fireEvent.keyDown(field, { key })).toBe(true);
    }

    expect(search).toHaveValue('');
  });

  test('Tab and keys with Ctrl after a tap stay on the field', async () => {
    const user = userEvent.setup();
    const onKeyDownCapture = vi.fn();
    render(
      <Picker
        label="Fruit"
        sheet
        searchable
        multiple
        options={fruits}
        onKeyDownCapture={onKeyDownCapture}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    await listbox();
    const search = screen.getByRole('combobox', { name: 'Search' });

    safariTap(option('Banana'));
    await user.keyboard('{Control>}a{/Control}');

    expect(search).not.toHaveFocus();
    expect(search).toHaveValue('');

    // A key the user's onKeyDownCapture prevents is left alone too.
    safariTap(option('Date'));
    onKeyDownCapture.mockImplementationOnce(
      (e: { preventDefault: () => void }) => e.preventDefault(),
    );
    await user.keyboard('x');

    expect(search).toHaveValue('');
    expect(search).not.toHaveFocus();
  });

  test('a tap that only stops the list, or on a disabled option, leaves the active option alone', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const onChange = vi.fn();
    render(
      <Picker
        label="Fruit"
        sheet
        multiple
        options={fruits}
        defaultValue={['apple']}
        onChange={onChange}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    const list = await listbox();
    safariTap(option('Banana'));
    await waitFor(() =>
      expect(option('Banana')).toHaveAttribute('data-active-item'),
    );

    // A tap on the moving list only stops it.
    fireEvent.scroll(list);
    safariTap(option('Date'));
    // Once it stands still, a tap on a disabled option does nothing.
    now.mockReturnValue(2000);
    fireEvent(list, new Event('scrollend'));
    safariTap(option('Cherry'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(option('Date')).not.toHaveAttribute('data-active-item');
    expect(option('Cherry')).not.toHaveAttribute('data-active-item');
    expect(option('Banana')).toHaveAttribute('data-active-item');

    now.mockRestore();
  });

  test('a tap on an option keeps focus in the search field after the user tapped it', async () => {
    const onChange = vi.fn();
    render(
      <Picker
        label="Fruit"
        sheet
        searchable
        multiple
        options={fruits}
        onChange={onChange}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    const search = await screen.findByRole('combobox', { name: 'Search' });
    // The user taps the search field to type, and the keyboard opens.
    fireEvent.pointerDown(search, { pointerType: 'touch' });
    act(() => search.focus());
    // A blur before the click could close the keyboard, move the sheet, and
    // make the tap only stop the list.
    let blurs = 0;
    let blursBeforeClick = -1;
    search.addEventListener('blur', () => (blurs += 1));
    const onClick = () => (blursBeforeClick = blurs);
    document.addEventListener('click', onClick, true);

    safariTap(option('Date'));
    document.removeEventListener('click', onClick, true);

    expect(blursBeforeClick).toBe(0);
    expect(onChange).toHaveBeenLastCalledWith(['date']);
    expect(search).toHaveFocus();
  });

  test('a click with the mouse on an option still moves focus to the search field', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet searchable multiple options={fruits} />);
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const search = await screen.findByRole('combobox', { name: 'Search' });
    act(() => screen.getByRole('combobox', { name: 'Fruit' }).focus());
    await user.click(option('Date'));

    expect(search).toHaveFocus();
  });

  test('is named by the label, and has its own close button', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    await user.click(field);
    const dialog = await screen.findByRole('dialog', { name: 'Fruit' });

    // Ariakit adds a hidden "Dismiss popup" button when there is none.
    expect(screen.queryByRole('button', { name: 'Dismiss popup' })).toBeNull();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(field).toHaveFocus());
  });

  test('is named by aria-label without a label', async () => {
    const user = userEvent.setup();
    render(<Picker aria-label="Fruit" sheet options={fruits} />);

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));

    expect(
      await screen.findByRole('dialog', { name: 'Fruit' }),
    ).toBeInTheDocument();
  });

  test('is named by aria-labelledby without a label', async () => {
    const user = userEvent.setup();
    render(
      <>
        <h2 id="fruit-heading">Fruit</h2>
        <Picker aria-labelledby="fruit-heading" sheet options={fruits} />
      </>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));

    expect(
      await screen.findByRole('dialog', { name: 'Fruit' }),
    ).toBeInTheDocument();
  });

  test('leaves room for the safe area again after pinch zoom or dismissal', async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight - 300,
      offsetTop: 0,
      scale: 1,
    });
    vi.stubGlobal('visualViewport', viewport);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet options={fruits} />);

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const dialog = await screen.findByRole('dialog');

    expect(dialog.style.getPropertyValue('--sheet-safe-area')).toBe('0px');

    viewport.scale = 2;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(dialog.style.getPropertyValue('--sheet-safe-area')).toBe('');

    viewport.scale = 1;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(dialog.style.getPropertyValue('--sheet-safe-area')).toBe('0px');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    viewport.height = window.innerHeight;
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));

    expect(
      (await screen.findByRole('dialog')).style.getPropertyValue(
        '--sheet-safe-area',
      ),
    ).toBe('');
  });
});

test('changing multiple gives the value the new shape', () => {
  const { field, rerender } = renderPicker({ defaultValue: 'apple' });

  expect(field).toHaveTextContent('Apple');

  rerender(<Picker label="Fruit" options={fruits} multiple />);

  expect(field).toHaveTextContent('Choose');
});

test('other props go to the field, and its own handlers still run', async () => {
  const onKeyDown = vi.fn();
  const onPointerDown = vi.fn();
  const { user, field } = renderPicker({
    title: 'Pick a fruit',
    'data-testid': 'fruit',
    onKeyDown,
    onPointerDown,
    onMouseEnter: vi.fn(),
  } as Partial<PickerProps>);

  expect(field).toHaveAttribute('title', 'Pick a fruit');
  expect(field).toHaveAttribute('data-testid', 'fruit');

  await user.click(field);

  expect(onPointerDown).toHaveBeenCalled();
  expect(await listbox()).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  // Typing on the closed field still chooses an option.
  await user.keyboard('d');

  expect(onKeyDown).toHaveBeenCalled();
  expect(field).toHaveTextContent('Date');
});

test('a handler that prevents the default turns off the typing on the field', async () => {
  const { user, field } = renderPicker({
    onKeyDown: (e) => e.preventDefault(),
  });
  act(() => field.focus());
  await user.keyboard('d');

  expect(field).toHaveTextContent('Choose');
});

test('an onKeyDown that stops propagation keeps the keys of the field', async () => {
  const onParentKeyDown = vi.fn();
  const user = userEvent.setup();
  render(
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div onKeyDown={onParentKeyDown}>
      <Picker
        label="Fruit"
        sheet={false}
        options={fruits}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </div>,
  );
  const field = screen.getByRole('combobox', { name: 'Fruit' });
  act(() => field.focus());

  await user.keyboard('d');

  expect(field).toHaveTextContent('Date');

  await user.keyboard('{ArrowDown}');

  expect(await listbox()).toBeInTheDocument();
  expect(onParentKeyDown).not.toHaveBeenCalled();
});

test('an onKeyDown that prevents the default turns off Arrow Down too', async () => {
  const { user, field } = renderPicker({
    onKeyDown: (e) => e.preventDefault(),
  });
  act(() => field.focus());
  await user.keyboard('{ArrowDown}');

  expect(screen.queryByRole('listbox')).toBeNull();
});

test('a Tooltip around a Picker sits on the field', async () => {
  const user = userEvent.setup();
  render(
    <Tooltip title="Pick a fruit">
      <Picker label="Fruit" sheet={false} options={fruits} />
    </Tooltip>,
  );
  const field = screen.getByRole('combobox', { name: 'Fruit' });

  // No extra tab stop around the field.
  await user.tab();

  expect(field).toHaveFocus();
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Pick a fruit');

  await user.keyboard('{Enter}');

  expect(await listbox()).toBeInTheDocument();
});

test('aria-invalid and aria-required from the caller reach the field', () => {
  const { field, rerender } = renderPicker({
    'aria-invalid': true,
    'aria-required': true,
  });

  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAttribute('aria-required', 'true');

  // `error` and `required` win.
  rerender(
    <Picker
      label="Fruit"
      sheet={false}
      options={fruits}
      error="Choose a fruit"
      required
      aria-invalid={false}
      aria-required={false}
    />,
  );

  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAttribute('aria-required', 'true');

  rerender(<Picker label="Fruit" sheet={false} options={fruits} />);

  expect(field).toHaveAttribute('aria-invalid', 'false');
  expect(field).not.toHaveAttribute('aria-required');
});

describe('in a portal', () => {
  // The popup around the list.
  const findPopup = async () =>
    (await listbox()).closest<HTMLElement>('[data-dialog]')!;

  const waitForPopupClose = () =>
    waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  test('is not inside a Panel, so its overflow hidden does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <Panel data-testid="panel">
        <Picker label="Fruit" sheet={false} options={fruits} />
      </Panel>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const popup = await findPopup();

    expect(screen.getByTestId('panel')).not.toContainElement(popup);
    expect(popup.parentElement).not.toHaveStyle({ position: 'fixed' });
  });

  test.each([
    ['a list', false],
    ['a list with search', true],
  ])(
    'inside a native <dialog>, %s goes into the dialog, and Escape closes only it',
    async (_, searchable) => {
      const user = userEvent.setup();
      render(
        <dialog open data-testid="native" lang="nb">
          <Picker
            label="Fruit"
            sheet={false}
            searchable={searchable}
            options={fruits}
          />
        </dialog>,
      );
      const native = watchDialogEscape(screen.getByTestId('native'));
      const field = screen.getByRole('combobox', { name: 'Fruit' });

      // A modal <dialog> makes the rest of the page inert, and is drawn
      // above it. Fixed, so the dialog's own overflow does not cut it off.
      await user.click(field);
      const popup = await findPopup();

      expect(screen.getByTestId('native')).toContainElement(popup);
      expect(popup.parentElement).toHaveStyle({ position: 'fixed' });
      expect(popup).toHaveAttribute('lang', 'nb');

      if (searchable) {
        await waitFor(() =>
          expect(
            screen.getByRole('combobox', { name: 'Search' }),
          ).toHaveFocus(),
        );
      }

      await user.keyboard('{Escape}');
      await waitForPopupClose();
      await waitFor(() => expect(field).toHaveFocus());

      expect(native.closed).toEqual([false]);

      // With the list closed, Escape closes the <dialog>.
      await user.keyboard('{Escape}');

      expect(native.closed).toEqual([false, true]);
    },
  );

  test.each([
    ['a list', false],
    ['a sheet', true],
  ])('in a Modal, Escape with search text closes only %s', async (_, sheet) => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Order" onDismiss={onDismiss}>
        <Picker label="Fruit" sheet={sheet} searchable options={fruits} />
      </Modal>,
    );
    const field = await screen.findByRole('combobox', { name: 'Fruit' });

    await user.click(field);
    const search = await screen.findByRole('combobox', { name: 'Search' });
    await user.type(search, 'an');
    await user.keyboard('{Escape}');
    await waitForPopupClose();

    expect(onDismiss).not.toHaveBeenCalled();

    // The search is empty when the list opens again.
    await user.click(field);

    expect(await screen.findByRole('combobox', { name: 'Search' })).toHaveValue(
      '',
    );

    await user.keyboard('{Escape}');
    await waitForPopupClose();

    await waitFor(() => expect(field).toHaveFocus());
    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('as a sheet inside a native <dialog>, it goes into the dialog, and Escape closes only it', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Picker label="Fruit" sheet options={fruits} />
        <button>Save</button>
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    await user.click(field);
    const sheet = await screen.findByRole('dialog', { name: 'Fruit' });

    expect(screen.getByTestId('native')).toContainElement(sheet);
    expect(sheet.closest('[inert]')).toBeNull();

    await user.keyboard('{Escape}');
    await waitForPopupClose();

    expect(native.closed).toEqual([false]);

    // The rest of the dialog can be used again.
    await waitFor(() => expect(field).toHaveFocus());

    expect(
      screen.getByRole('button', { name: 'Save' }).closest('[inert]'),
    ).toBeNull();
  });

  test('inside a Popover in a <dialog>, it is fixed, so the dialog does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Popover
          title="Filters"
          content={<Picker label="Fruit" sheet={false} options={fruits} />}
        >
          <button>Open</button>
        </Popover>
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(await screen.findByRole('combobox', { name: 'Fruit' }));
    const popup = await findPopup();

    expect(screen.getByTestId('native')).toContainElement(popup);
    expect(popover).not.toContainElement(popup);
    expect(popup.parentElement).toHaveStyle({ position: 'fixed' });

    // The first Escape closes the list, the second the popover. Neither
    // closes the <dialog>.
    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');
    await waitForPopupClose();

    expect(popover).toBeVisible();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull(),
    );

    expect(native.closed).toEqual([false, false]);
  });

  test.each([
    ['a list', false],
    ['a sheet', true],
  ])('as %s, keeps the colors of a ThemeScope', async (_, sheet) => {
    const user = userEvent.setup();
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
      >
        <Picker label="Fruit" sheet={sheet} options={fruits} />
      </ThemeScope>,
    );

    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const popup = await findPopup();

    expect(screen.getByTestId('scope')).not.toContainElement(popup);
    expect(popup.style.getPropertyValue('--colors-surface')).toBe('#06131c');
  });

  test('in a web component in a <dialog>, it goes into the dialog', async () => {
    const user = userEvent.setup();
    const dialog = document.createElement('dialog');
    dialog.open = true;
    const host = document.createElement('div');
    dialog.append(host);
    document.body.append(dialog);
    onTestFinished(() => dialog.remove());
    const container = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(container);
    render(<Picker label="Fruit" sheet={false} options={fruits} />, {
      container,
    });

    await user.click(
      within(container).getByRole('combobox', { name: 'Fruit' }),
    );
    await waitFor(() =>
      expect(dialog.querySelector('[role=listbox]')).not.toBeNull(),
    );
  });

  test('in the slot of a <dialog> in a web component, it goes into that dialog', async () => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<dialog open><slot></slot></dialog>';
    const container = document.createElement('div');
    host.append(container);
    document.body.append(host);
    onTestFinished(() => host.remove());
    render(<Picker label="Fruit" sheet={false} options={fruits} />, {
      container,
    });

    const field = within(container).getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    const dialog = shadow.querySelector('dialog')!;
    await waitFor(() =>
      expect(dialog.querySelector('[role=listbox]')).not.toBeNull(),
    );
    await user.click(within(dialog).getByRole('option', { name: 'Banana' }));

    expect(field).toHaveTextContent('Banana');
  });

  test('in a <dialog> that createPortal put on the body from a Popover, it goes into the dialog', async () => {
    const user = userEvent.setup();
    function Editor() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Edit</button>
          {open &&
            createPortal(
              <dialog open data-testid="native">
                <Picker label="Fruit" sheet={false} options={fruits} />
              </dialog>,
              document.body,
            )}
        </>
      );
    }
    render(
      <Popover title="Actions" content={<Editor />}>
        <button>Open</button>
      </Popover>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.click(await screen.findByRole('combobox', { name: 'Fruit' }));
    const popup = await findPopup();

    // Not in the Popover's portal: a modal <dialog> would make it inert.
    expect(screen.getByTestId('native')).toContainElement(popup);

    await user.click(option('Banana'));

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'Banana',
    );
  });
});

describe('form reset in a shadow root', () => {
  test.each([
    ['with a name', { name: 'fruit' }, false],
    ['without a name', {}, false],
    ['in the form named with `form`', { form: 'outside' }, true],
  ])('puts back the default value %s', async (_, props, outside) => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    document.body.append(host);
    onTestFinished(() => host.remove());
    const shadow = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadow.append(container);
    render(
      <>
        <form>
          <Picker
            label="Fruit"
            sheet={false}
            options={fruits}
            defaultValue="apple"
            {...props}
          />
          {!outside && <button type="reset">Reset</button>}
        </form>
        <form id="outside">
          {outside && <button type="reset">Reset</button>}
        </form>
      </>,
      { container },
    );
    const field = within(container).getByRole('combobox', { name: 'Fruit' });
    await user.click(field);
    const findOption = () =>
      [
        ...shadow.querySelectorAll('[role=option]'),
        ...document.querySelectorAll('[role=option]'),
      ].find((item) => item.textContent === 'Date');
    await waitFor(() => expect(findOption()).toBeTruthy());
    await user.click(findOption()!);

    expect(field).toHaveTextContent('Date');

    await user.click(within(container).getByRole('button', { name: 'Reset' }));

    expect(field).toHaveTextContent('Apple');
  });

  test('returns focus to the field on Clear inside a shadow root', async () => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadow.append(container);
    try {
      render(
        <Picker
          label="Fruit"
          sheet={false}
          options={fruits}
          defaultValue="apple"
          clearable
        />,
        { container },
      );
      const field = within(container).getByRole('combobox', { name: 'Fruit' });
      const clear = within(container).getByRole('button', { name: 'Clear' });
      await user.click(clear);

      expect(shadow.activeElement).toBe(field);
    } finally {
      host.remove();
    }
  });
});

describe('Picker in a fieldset that is disabled while it is open', () => {
  const renderOpen = async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <fieldset data-testid="fieldset">
        <Picker
          label="Fruit"
          sheet={false}
          options={fruits}
          onChange={onChange}
        />
      </fieldset>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await listbox();
    const fieldset = screen.getByTestId<HTMLFieldSetElement>('fieldset');
    return { onChange, fieldset };
  };

  test('closes the list', async () => {
    const { fieldset } = await renderOpen();
    act(() => {
      fieldset.disabled = true;
    });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  });

  test('does not change the value', async () => {
    const { onChange, fieldset } = await renderOpen();
    const banana = option('Banana');
    // Before the list sees it and closes.
    act(() => {
      fieldset.disabled = true;
      fireEvent.click(banana);
    });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent(
      'Choose',
    );
  });
});

test('resets to defaultValue even when form onReset stops propagation', async () => {
  const user = userEvent.setup();
  render(
    <form onReset={(event) => event.stopPropagation()}>
      <Picker
        label="Fruit"
        sheet={false}
        options={fruits}
        defaultValue="apple"
      />
      <button type="reset">Reset</button>
    </form>,
  );
  const field = screen.getByRole('combobox', { name: 'Fruit' });
  await user.click(field);
  await user.click(option('Banana'));

  expect(field).toHaveTextContent('Banana');

  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(field).toHaveTextContent('Apple'));
});

test('selectedOptions gives the label of a chosen value that is not in the list', async () => {
  const { user, field } = renderPicker({
    multiple: true,
    selectedOptions: [
      { value: 'plum', label: 'Plum (sold out)' },
      { value: 'apple', label: 'Old name' },
    ],
    defaultValue: ['plum', 'apple'],
  });

  // The label in `options` wins.
  expect(field).toHaveTextContent('Plum (sold out), Apple');

  await user.click(field);

  expect(within(await listbox()).getAllByRole('option')).toHaveLength(4);
});

describe('with a function in options', () => {
  const customers: PickerOption[] = [
    { value: '1', label: 'Fjordlys AS', description: 'Bergen' },
    { value: '2', label: 'Fjordlys AS', description: 'Oslo' },
    { value: '3', label: 'Nordvik Bygg' },
  ];

  const find = (search: string) =>
    customers.filter((customer) =>
      customer.label.toLowerCase().includes(search.toLowerCase()),
    );

  // Ariakit marks an option on the next paint, outside act(). The wrapper
  // of `waitFor` allows that.
  const settle = (answer: () => void) =>
    getConfig().asyncWrapper(async () => {
      answer();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

  // A server that answers when the test says so.
  function slowServer() {
    const requests: {
      search: string;
      signal: AbortSignal;
      answer: (options: PickerOption[]) => Promise<void>;
      fail: () => Promise<void>;
    }[] = [];

    const loadOptions = vi.fn<PickerLoadOptions>(
      (search, signal) =>
        new Promise((resolve, reject) => {
          requests.push({
            search,
            signal,
            answer: (options) => settle(() => resolve(options)),
            fail: () => settle(() => reject(new Error('No network'))),
          });
        }),
    );

    const request = (search: string) =>
      waitFor(() => {
        const last = requests.at(-1);

        expect(last?.search).toBe(search);

        return last!;
      });

    return { loadOptions, requests, request };
  }

  // A failed request is logged in development.
  const mockWarn = () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    return warn;
  };

  const status = () => screen.getByRole('status');
  const searchField = () => screen.getByRole('combobox', { name: 'Search' });

  test('asks for nothing until it opens, then shows the first options', async () => {
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    expect(loadOptions).not.toHaveBeenCalled();

    await user.click(field);
    const first = await request('');

    expect(status()).toHaveTextContent('Loading');
    expect(await listbox()).toHaveAttribute('aria-busy', 'true');

    await first.answer(customers);

    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(status()).toBeEmptyDOMElement();
    expect(screen.getByRole('listbox')).not.toHaveAttribute('aria-busy');
    expect(loadOptions).toHaveBeenCalledTimes(1);
  });

  test('searches with the typed text, and gives the value and not the text', async () => {
    const onChange = vi.fn();
    const loadOptions = vi.fn(async (search: string) => find(search));
    const { user, field } = renderPicker({
      options: loadOptions,
      onChange,
    });

    await user.click(field);
    await screen.findByRole('option', { name: 'Nordvik Bygg' });
    await user.type(searchField(), ' fjord ');
    await user.click(
      await screen.findByRole('option', { name: 'Fjordlys ASOslo' }),
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith('2');
    // One request when it opens, and one for all the letters.
    expect(loadOptions.mock.calls.map(([search]) => search)).toEqual([
      '',
      'fjord',
    ]);
  });

  test('shows the result as it is, also when the label does not have the text', async () => {
    const { user, field } = renderPicker({
      options: async (search) => (search === '99887766' ? customers : []),
    });

    await user.click(field);
    await user.type(searchField(), '99887766');

    expect(await screen.findAllByRole('option')).toHaveLength(3);
  });

  test('shows no options for an older search, and Enter chooses none of them', async () => {
    const onChange = vi.fn();
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({
      options: loadOptions,
      onChange,
    });

    await user.click(field);
    await (await request('')).answer(customers);
    await user.type(searchField(), 'nord{Enter}');

    expect(screen.queryByRole('option')).toBeNull();
    expect(status()).toHaveTextContent('Loading');
    expect(onChange).not.toHaveBeenCalled();

    await (await request('nord')).answer(find('nord'));
    await waitFor(() =>
      expect(option('Nordvik Bygg')).toHaveAttribute('data-active-item'),
    );
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledExactlyOnceWith('3');
  });

  test('marks no option while an input method composes text', async () => {
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    await (await request('')).answer(customers);
    const input = searchField();
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: 'nord' }, isComposing: true });
    await (await request('nord')).answer(find('nord'));

    expect(option('Nordvik Bygg')).not.toHaveAttribute('data-active-item');

    fireEvent.compositionEnd(input);

    await waitFor(() =>
      expect(option('Nordvik Bygg')).toHaveAttribute('data-active-item'),
    );
  });

  // Chrome and Firefox mark the key that ends the composing. Safari only
  // gives it keyCode 229.
  test.each([{ isComposing: true }, { keyCode: 229 }])(
    'the keys of an input method do not choose an option (%o)',
    async (composing) => {
      const onChange = vi.fn();
      const { user, field } = renderPicker({
        options: customers,
        searchable: true,
        onChange,
      });
      await user.click(field);
      await user.type(searchField(), 'fjord');
      const [first, second] = screen.getAllByRole('option');
      await waitFor(() => expect(first).toHaveAttribute('data-active-item'));

      for (const key of ['ArrowDown', 'End', 'Enter']) {
        fireEvent.keyDown(searchField(), { key, ...composing });
      }
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(onChange).not.toHaveBeenCalled();
      expect(first).toHaveAttribute('data-active-item');
      expect(second).not.toHaveAttribute('data-active-item');

      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledExactlyOnceWith('1');
    },
  );

  test('stops an old request, and ignores its answer', async () => {
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    const old = await request('');
    await user.type(searchField(), 'nord');

    expect(old.signal.aborted).toBe(true);

    await (await request('nord')).answer(find('nord'));
    await old.answer(customers);

    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  test('closing stops the request, and it loads again when it opens', async () => {
    const { loadOptions, request, requests } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    const first = await request('');
    await user.keyboard('{Escape}');

    expect(first.signal.aborted).toBe(true);

    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await user.click(field);
    await waitFor(() => expect(requests).toHaveLength(2));
    await requests[1]!.answer(customers);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await user.click(field);

    // The options from the last time can be old.
    expect(screen.queryByRole('option')).toBeNull();

    await waitFor(() => expect(requests).toHaveLength(3));
  });

  test('says when it fails, and loads again with "Try again"', async () => {
    const warn = mockWarn();
    const { loadOptions, request, requests } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    await (await request('')).fail();

    expect(status()).toHaveTextContent('Could not load the options');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Picker: could not load the options.',
      new Error('No network'),
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(status()).toHaveTextContent('Loading');
    expect(searchField()).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

    await waitFor(() => expect(requests).toHaveLength(2));
    await requests[1]!.answer(customers);

    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  test('"Try again" after a tap leaves the search field alone', async () => {
    mockWarn();
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    await (await request('')).fail();
    const button = screen.getByRole('button', { name: 'Try again' });
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    fireEvent.click(button);

    expect(field).toHaveFocus();
    expect(await listbox()).toBeInTheDocument();
  });

  test('a stopped request that fails is not logged or shown', async () => {
    const warn = mockWarn();
    const { loadOptions, request } = slowServer();
    const { user, field } = renderPicker({ options: loadOptions });

    await user.click(field);
    const old = await request('');
    await user.type(searchField(), 'nord');
    await old.fail();

    expect(warn).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent('Loading');
  });

  test('also fails when the function throws at once', async () => {
    mockWarn();
    const { user, field } = renderPicker({
      options: () => {
        throw new Error('No session');
      },
    });

    await user.click(field);

    expect(
      await screen.findByText('Could not load the options'),
    ).toBeInTheDocument();
  });

  test('asks the user to type when an empty search has no options', async () => {
    const { user, field } = renderPicker({
      options: async () => [],
    });

    await user.click(field);
    await waitFor(() => expect(status()).toHaveTextContent('Type to search'));
    await user.type(searchField(), 'x');
    await waitFor(() => expect(status()).toHaveTextContent('No matches'));
  });

  test('without a search field, an empty result is "No matches"', async () => {
    const { user, field } = renderPicker({
      searchable: false,
      options: async () => [],
    });

    await user.click(field);
    await waitFor(() => expect(status()).toHaveTextContent('No matches'));
  });

  test('selectedOptions gives the label and icon of the first value, and is not in the list', async () => {
    const { user, field } = renderPicker({
      options: async () => customers,
      selectedOptions: [
        { value: '9', label: 'Havbris', icon: <svg data-testid="logo" /> },
      ],
      defaultValue: '9',
    });

    expect(field).toHaveTextContent('Havbris');
    expect(within(field).getByTestId('logo')).toBeInTheDocument();

    await user.click(field);
    await screen.findByRole('option', { name: 'Nordvik Bygg' });

    expect(screen.queryByRole('option', { name: 'Havbris' })).toBeNull();
  });

  test('selectedOptions chooses nothing', () => {
    const { field } = renderPicker({
      options: async () => customers,
      selectedOptions: [{ value: '9', label: 'Havbris' }],
    });

    expect(field).toHaveTextContent('Choose');
  });

  test('sends a value from selectedOptions with a form, and a reset gives it back', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <Picker
          label="Customer"
          name="customer"
          sheet={false}
          options={async () => customers}
          selectedOptions={[{ value: '9', label: 'Havbris' }]}
          defaultValue="9"
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const field = screen.getByRole('combobox', { name: 'Customer' });
    const sent = () =>
      new FormData(container.querySelector('form')!).getAll('customer');

    expect(sent()).toEqual(['9']);

    await user.click(field);
    await user.click(
      await screen.findByRole('option', { name: 'Nordvik Bygg' }),
    );

    expect(field).toHaveTextContent('Nordvik Bygg');
    expect(sent()).toEqual(['3']);

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    await waitFor(() => expect(field).toHaveTextContent('Havbris'));

    expect(sent()).toEqual(['9']);
  });

  test('chosen options keep their labels when they are not in a new result', async () => {
    const { user, field, container } = renderPicker({
      multiple: true,
      name: 'customer',
      options: async (search) => find(search),
    });

    await user.click(field);
    await user.click(
      await screen.findByRole('option', { name: 'Nordvik Bygg' }),
    );
    await user.type(searchField(), 'fjord');
    await user.click(
      await screen.findByRole('option', { name: 'Fjordlys ASBergen' }),
    );

    expect(field).toHaveTextContent('Nordvik Bygg, Fjordlys AS');

    const select = container.querySelector('select')!;

    expect(Array.from(select.selectedOptions, (o) => o.value).sort()).toEqual([
      '1',
      '3',
    ]);
  });

  test('typing on the closed field opens it with that search', async () => {
    const loadOptions = vi.fn(async (search: string) => find(search));
    const { user, field } = renderPicker({ options: loadOptions });

    act(() => field.focus());
    await user.keyboard('n');
    await screen.findByRole('option', { name: 'Nordvik Bygg' });

    expect(loadOptions).toHaveBeenCalledExactlyOnceWith(
      'n',
      expect.any(AbortSignal),
    );
  });

  test('options can change between a list and a function while it is open', async () => {
    const { loadOptions, request } = slowServer();
    const picker = (options: PickerProps['options']) => (
      <Picker label="Customer" sheet={false} options={options} />
    );
    const user = userEvent.setup();
    const { rerender } = render(picker(fruits));

    await user.click(screen.getByRole('combobox', { name: 'Customer' }));

    expect(await screen.findAllByRole('option')).toHaveLength(4);

    rerender(picker(loadOptions));
    const first = await request('');

    expect(screen.queryByRole('option')).toBeNull();
    expect(status()).toHaveTextContent('Loading');

    rerender(picker(fruits));

    expect(first.signal.aborted).toBe(true);
    expect(await screen.findAllByRole('option')).toHaveLength(4);
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('an inline function does not load again on every render', async () => {
    const load = vi.fn(async () => customers);
    const picker = () => (
      <Picker label="Customer" sheet={false} options={() => load()} />
    );
    const user = userEvent.setup();
    const { rerender } = render(picker());

    await user.click(screen.getByRole('combobox', { name: 'Customer' }));
    await screen.findAllByRole('option');
    rerender(picker());
    rerender(picker());
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect(load).toHaveBeenCalledTimes(1);
  });
});

test('Picker search keys work for a cross-realm HTMLInputElement', async () => {
  const user = userEvent.setup();
  render(<Picker label="Item" sheet={false} searchable options={many(120)} />);

  await user.click(screen.getByRole('combobox', { name: 'Item' }));
  await screen.findByRole('listbox');
  const search = screen.getByRole('combobox', { name: 'Search' });
  search.focus();

  // Simulate another realm where the element is not an instance of this
  // window's HTMLInputElement.
  vi.stubGlobal('HTMLInputElement', class {});
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  // With no active option, Home in the search input must move the caret,
  // not be intercepted by the list handler.
  const event = new KeyboardEvent('keydown', {
    key: 'Home',
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    search.dispatchEvent(event);
  });

  expect(event.defaultPrevented).toBe(false);
});
