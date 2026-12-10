import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { onTestFinished } from 'vitest';

import { Panel } from './Panel';
import { Picker, type PickerOption, type PickerProps } from './Picker';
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

test('chooses an option with mouse or keyboard and cancels with Escape', async () => {
  const onChange = vi.fn();
  const { user, field, unmount } = renderPicker({ onChange });
  expect(field).toHaveTextContent('Choose');

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Banana' }),
  );
  expect(onChange).toHaveBeenCalledWith('banana');
  expect(field).toHaveTextContent('Banana');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  await waitFor(() => expect(field).toHaveFocus());
  unmount();

  const onKeyboardChange = vi.fn();
  const { user: kbUser, field: kbField } = renderPicker({
    onChange: onKeyboardChange,
    defaultValue: 'apple',
  });
  act(() => kbField.focus());
  await kbUser.keyboard('{ArrowDown}');
  await listbox();
  await waitFor(() =>
    expect(option('Apple')).toHaveAttribute('data-active-item'),
  );
  // The disabled Cherry is skipped.
  await kbUser.keyboard('{ArrowDown}{ArrowDown}');
  expect(option('Date')).toHaveAttribute('data-active-item');
  await kbUser.keyboard('{Enter}');
  expect(onKeyboardChange).toHaveBeenLastCalledWith('date');
  expect(kbField).toHaveTextContent('Date');

  await kbUser.keyboard('{Enter}');
  await listbox();
  await kbUser.keyboard('{ArrowUp}{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  expect(kbField).toHaveTextContent('Date');
  expect(onKeyboardChange).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(kbField).toHaveFocus());
});

test('ignores disabled options, re-selecting the current option, and keys when all are disabled', async () => {
  const onChange = vi.fn();
  const { user, field, unmount } = renderPicker({
    onChange,
    defaultValue: 'apple',
  });

  await user.click(field);
  await listbox();
  expect(option('Cherry')).toHaveAttribute('aria-disabled', 'true');
  // It can not be clicked: Ariakit sets pointer-events: none on it.
  fireEvent.click(option('Cherry'));
  expect(onChange).not.toHaveBeenCalled();

  await user.click(option('Apple'));
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
  expect(onChange).not.toHaveBeenCalled();
  unmount();

  const { user: allDisabledUser, field: allDisabledField } = renderPicker({
    options: fruits.map((fruit) => ({ ...fruit, disabled: true })),
  });
  await allDisabledUser.click(allDisabledField);
  await listbox();
  await allDisabledUser.keyboard('{End}{Home}{PageDown}');
  expect(screen.queryByRole('option', { selected: true })).toBeNull();
  expect(
    screen
      .getAllByRole('option')
      .some((o) => o.hasAttribute('data-active-item')),
  ).toBe(false);
});

test('searches options case- and accent-insensitively, shows empty state, and resets on reopen', async () => {
  const { user, field, unmount } = renderPicker({ searchable: true });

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
  unmount();

  const { user: accentUser, field: accentField } = renderPicker({
    searchable: true,
    options: [
      { value: 'malmo', label: 'Malmö' },
      { value: 'cafe', label: 'Café' },
      { value: 'tromso', label: 'Tromsø' },
    ],
  });
  await accentUser.click(accentField);
  const accentSearch = await screen.findByRole('combobox', { name: 'Search' });

  await accentUser.type(accentSearch, 'malmo');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Malmö',
  ]);
  await accentUser.clear(accentSearch);
  await accentUser.type(accentSearch, 'CAFE');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Café',
  ]);
  // ø is a letter of its own.
  await accentUser.clear(accentSearch);
  await accentUser.type(accentSearch, 'Tromso');
  expect(screen.queryAllByRole('option')).toHaveLength(0);
});

test('auto-enables search above 10 options and opens search when typing on a closed field', async () => {
  const user = userEvent.setup();
  const { rerender, unmount } = render(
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
  unmount();

  const { user: typeUser, field } = renderPicker({ searchable: true });
  act(() => field.focus());
  await typeUser.keyboard('d');
  const search = await screen.findByRole('combobox', { name: 'Search' });
  expect(search).toHaveValue('d');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Date',
  ]);
});

test('typeahead on a closed field cycles matches, ignores accents, and skips multiple mode', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const options: PickerOption[] = [
      { value: 'bergen', label: 'Bergen' },
      { value: 'bodo', label: 'Bodø', disabled: true },
      { value: 'boston', label: 'Boston' },
      { value: 'oslo', label: 'Oslo' },
      { value: 'otta', label: 'Otta' },
    ];
    const onChange = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = render(
      <Picker
        label="City"
        sheet={false}
        options={options}
        onChange={onChange}
      />,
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
    unmount();

    const { unmount: unmountAccent } = render(
      <Picker
        label="Fruit"
        sheet={false}
        searchable={false}
        options={[
          { value: 'oslo', label: 'Oslo' },
          { value: 'alesund', label: 'Ålesund' },
        ]}
      />,
    );
    const accentField = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => accentField.focus());
    await user.keyboard('al');
    expect(accentField).toHaveTextContent('Ålesund');
    unmountAccent();

    const multiChange = vi.fn();
    render(
      <Picker
        label="Fruit"
        sheet={false}
        multiple
        options={fruits}
        onChange={multiChange}
      />,
    );
    const multiField = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => multiField.focus());
    await user.keyboard('b');
    expect(multiChange).not.toHaveBeenCalled();
    expect(multiField).toHaveTextContent('Choose');
  } finally {
    vi.useRealTimers();
  }
});

test('typeahead follows displayed group order and handles space as part of a word or opener', async () => {
  const { user, field, unmount } = renderPicker({
    options: [
      { value: 'oslo', label: 'Oslo', group: 'Norway' },
      { value: 'oxford', label: 'Oxford', group: 'England' },
      { value: 'orkanger', label: 'Orkanger', group: 'Norway' },
    ],
  });
  act(() => field.focus());
  // Shown as Oslo, Orkanger (Norway), then Oxford (England).
  await user.keyboard('o');
  expect(field).toHaveTextContent('Oslo');
  await user.keyboard('o');
  expect(field).toHaveTextContent('Orkanger');
  await user.keyboard('o');
  expect(field).toHaveTextContent('Oxford');
  unmount();

  const {
    user: wordUser,
    field: wordField,
    unmount: unmountWord,
  } = renderPicker({
    options: [
      { value: 'newark', label: 'Newark' },
      { value: 'ny', label: 'New York' },
    ],
  });
  act(() => wordField.focus());
  await wordUser.keyboard('new y');
  expect(wordField).toHaveTextContent('New York');
  expect(screen.queryByRole('listbox')).toBeNull();
  unmountWord();

  const { user: spaceUser, field: spaceField } = renderPicker();
  act(() => spaceField.focus());
  await spaceUser.keyboard(' ');
  expect(await listbox()).toBeInTheDocument();
});

test('multiple mode toggles options, keeps list and search open, and resets shape when toggled', async () => {
  const onChange = vi.fn();
  const { user, field, unmount } = renderPicker({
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
  unmount();

  const {
    user: searchUser,
    field: searchField,
    unmount: unmountSearch,
  } = renderPicker({
    multiple: true,
    searchable: true,
  });
  await searchUser.click(searchField);
  const search = await screen.findByRole('combobox', { name: 'Search' });
  await searchUser.type(search, 'a');
  await searchUser.click(option('Banana'));
  expect(search).toHaveValue('a');
  unmountSearch();

  const { field: shapeField, rerender } = renderPicker({
    defaultValue: 'apple',
  });
  expect(shapeField).toHaveTextContent('Apple');
  rerender(<Picker label="Fruit" options={fruits} multiple />);
  expect(shapeField).toHaveTextContent('Choose');
});

test('clearable clears single and multiple values and restores focus', async () => {
  const onChange = vi.fn();
  const { user, field, unmount } = renderPicker({
    clearable: true,
    defaultValue: 'apple',
    onChange,
  });
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onChange).toHaveBeenCalledWith(null);
  expect(field).toHaveTextContent('Choose');
  expect(field).toHaveFocus();
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  unmount();

  const onMultiChange = vi.fn();
  const { user: multiUser } = renderPicker({
    multiple: true,
    clearable: true,
    defaultValue: ['apple', 'date'],
    onChange: onMultiChange,
  });
  await multiUser.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onMultiChange).toHaveBeenCalledWith([]);
});

test('controlled value follows parent state, ignores changes without onChange, and displays unknown values', async () => {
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
  const { unmount } = render(<Controlled />);
  const field = screen.getByRole('combobox', { name: 'Fruit' });
  expect(field).toHaveTextContent('Apple');

  await user.click(field);
  await user.click(
    within(await listbox()).getByRole('option', { name: 'Date' }),
  );
  expect(screen.getByTestId('value')).toHaveTextContent('date');

  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(field).toHaveTextContent('Choose');
  unmount();

  const {
    user: fixedUser,
    field: fixedField,
    unmount: unmountFixed,
  } = renderPicker({ value: 'apple' });
  await fixedUser.click(fixedField);
  await fixedUser.click(
    within(await listbox()).getByRole('option', { name: 'Date' }),
  );
  expect(fixedField).toHaveTextContent('Apple');
  unmountFixed();

  const { field: unknownField } = renderPicker({ value: 'kiwi' });
  expect(unknownField).toHaveTextContent('kiwi');
});

test('renders placeholder, icons, option groups, and option descriptions', async () => {
  const iconOptions = [{ value: 'no', label: 'Norway', icon: <b>NO</b> }];
  const { field, rerender, unmount } = renderPicker({
    options: iconOptions,
    placeholder: 'Pick a country',
  });
  expect(field).toHaveTextContent('Pick a country');
  expect(field).toHaveAttribute('data-placeholder');

  rerender(<Picker label="Fruit" options={iconOptions} value="no" />);
  expect(field).toHaveTextContent('NONorway');
  expect(field).not.toHaveAttribute('data-placeholder');
  unmount();

  const {
    user: groupUser,
    field: groupField,
    unmount: unmountGroups,
  } = renderPicker({
    options: [
      { value: 'oslo', label: 'Oslo', group: 'Europe' },
      { value: 'tokyo', label: 'Tokyo', group: 'Asia' },
      { value: 'utc', label: 'UTC' },
      { value: 'berlin', label: 'Berlin', group: 'Europe' },
    ],
  });
  await groupUser.click(groupField);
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
  unmountGroups();

  const { user: descUser, field: descField } = renderPicker({
    options: [{ value: 'pro', label: 'Pro', description: 'For teams' }],
  });
  await descUser.click(descField);
  await listbox();
  expect(screen.getByRole('option', { name: /Pro/ })).toHaveTextContent(
    'ProFor teams',
  );
});

test('forwards aria-describedby, aria-invalid, and aria-required with error and required precedence', () => {
  const { field, unmount } = renderPicker({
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
  unmount();

  const { field: ariaField, rerender } = renderPicker({
    'aria-invalid': true,
    'aria-required': true,
  });
  expect(ariaField).toHaveAttribute('aria-invalid', 'true');
  expect(ariaField).toHaveAttribute('aria-required', 'true');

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
  expect(ariaField).toHaveAttribute('aria-invalid', 'true');
  expect(ariaField).toHaveAttribute('aria-required', 'true');

  rerender(<Picker label="Fruit" sheet={false} options={fruits} />);
  expect(ariaField).toHaveAttribute('aria-invalid', 'false');
  expect(ariaField).not.toHaveAttribute('aria-required');
});

test('forwards custom props, id, autoFocus, and event handlers while respecting preventDefault and stopPropagation', async () => {
  const onFocus = vi.fn();
  const onBlur = vi.fn();
  const { unmount: unmountFocus } = render(
    <Picker
      aria-label="Fruit"
      id="custom-id"
      options={fruits}
      onFocus={onFocus}
      onBlur={onBlur}
      autoFocus
    />,
  );
  const focusedField = screen.getByRole('combobox', { name: 'Fruit' });
  expect(focusedField.id).toBe('custom-id');
  await waitFor(() => expect(focusedField).toHaveFocus());
  expect(onFocus).toHaveBeenCalled();
  act(() => focusedField.blur());
  expect(onBlur).toHaveBeenCalled();
  unmountFocus();

  const onKeyDown = vi.fn();
  const onPointerDown = vi.fn();
  const { user, field, unmount } = renderPicker({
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
  unmount();

  const {
    user: preventUser,
    field: preventField,
    unmount: unmountPrevent,
  } = renderPicker({
    onKeyDown: (e) => e.preventDefault(),
  });
  act(() => preventField.focus());
  await preventUser.keyboard('d');
  expect(preventField).toHaveTextContent('Choose');
  unmountPrevent();

  const onParentKeyDown = vi.fn();
  const stopUser = userEvent.setup();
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
  const stopField = screen.getByRole('combobox', { name: 'Fruit' });
  act(() => stopField.focus());
  await stopUser.keyboard('d');
  expect(stopField).toHaveTextContent('Date');
  await stopUser.keyboard('{ArrowDown}');
  expect(await listbox()).toBeInTheDocument();
  expect(onParentKeyDown).not.toHaveBeenCalled();
});

test('works inside a Tooltip without adding a tab stop', async () => {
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

describe('in a form', () => {
  const entries = (form: HTMLFormElement) => [...new FormData(form).entries()];

  test('submits FormData, validates required, and syncs browser autofill', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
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
    unmount();

    const { unmount: unmountRequired } = render(
      <form data-testid="form">
        <Picker label="Fruit" name="fruit" required options={fruits} />
      </form>,
    );
    const reqForm = screen.getByTestId<HTMLFormElement>('form');
    expect(reqForm.checkValidity()).toBe(false);
    act(() => reqForm.querySelector('select')!.focus());
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveFocus();
    unmountRequired();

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

  test('form reset works without a name, with a form attribute, and ignores other forms', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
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
    unmount();

    const { unmount: unmountFormAttr } = render(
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
    const attrField = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(attrField);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );
    // It belongs to the form named with `form`, like a native select.
    await user.click(screen.getByRole('button', { name: 'Reset inner' }));
    expect(attrField).toHaveTextContent('Date');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(attrField).toHaveTextContent('Apple');
    unmountFormAttr();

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
    const namedField = screen.getByRole('combobox', { name: 'Fruit' });
    fireEvent.change(document.querySelector('select')!, {
      target: { value: 'date' },
    });
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(namedField).toHaveTextContent('Date');
  });

  test('form reset uses current defaultValue, finds late-rendered forms, and respects preventDefault', async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(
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
    unmount();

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
    const { rerender: rerenderLate } = render(<Page showForm={false} />);
    rerenderLate(<Page showForm />);
    const lateField = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(lateField);
    await user.click(
      within(await listbox()).getByRole('option', { name: 'Date' }),
    );

    const form = document.getElementById('order')!;
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(lateField).toHaveTextContent('Date');

    form.removeEventListener('reset', stop);
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(lateField).toHaveTextContent('Apple');
  });

  test('form reset works inside a shadow root', async () => {
    const user = userEvent.setup();
    const cases = [
      ['with a name', { name: 'fruit' }, false],
      ['without a name', {}, false],
      ['in the form named with `form`', { form: 'outside' }, true],
    ] as const;

    for (const [label, props, outside] of cases) {
      const host = document.createElement('div');
      document.body.append(host);
      const shadow = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadow.append(container);
      const { unmount } = render(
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
      try {
        const field = within(container).getByRole('combobox', {
          name: 'Fruit',
        });
        await user.click(field);
        const findOption = () =>
          [
            ...shadow.querySelectorAll('[role=option]'),
            ...document.querySelectorAll('[role=option]'),
          ].find((item) => item.textContent === 'Date');
        await waitFor(() => expect(findOption(), label).toBeTruthy());
        await user.click(findOption()!);
        expect(field, label).toHaveTextContent('Date');

        await user.click(
          within(container).getByRole('button', { name: 'Reset' }),
        );
        expect(field, label).toHaveTextContent('Apple');
      } finally {
        unmount();
        host.remove();
      }
    }
  });
});

describe('with many options', () => {
  // Item 1 and Item 3 to 6 are disabled.
  const withDisabled = () =>
    many(1000).map((item, index) => ({
      ...item,
      disabled: index === 0 || (index >= 2 && index <= 5),
    }));

  test('virtualizes large option lists and opens to the selected option', async () => {
    const { user, field, unmount } = renderPicker({ options: many(1000) });

    await user.click(field);
    await listbox();
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(150);
    expect(options[0]).toHaveAttribute('aria-setsize', '1000');
    expect(options[0]).toHaveAttribute('aria-posinset', '1');
    unmount();

    const { user: selUser, field: selField } = renderPicker({
      options: many(1000),
      defaultValue: 'v700',
    });
    await selUser.click(selField);
    await listbox();
    expect(option('Item 700')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('option', { name: 'Item 1' })).toBeNull();
  });

  test('shifts the virtualized window on normal and fast scrolling', async () => {
    const { user, field, unmount } = renderPicker({ options: many(1000) });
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
    unmount();

    const { user: fastUser, field: fastField } = renderPicker({
      options: many(1000),
    });
    await fastUser.click(fastField);
    const fastList = await listbox();
    Object.defineProperty(fastList, 'scrollTop', { value: 0, writable: true });
    Object.defineProperty(fastList, 'clientHeight', { value: 300 });
    Object.defineProperty(fastList, 'scrollHeight', {
      get: () => fastList.querySelectorAll('[role="option"]').length * 40,
    });
    // Every rendered option is above the top of the list.
    vi.spyOn(fastList, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 500, width: 300, height: 300 }),
    );
    fastList.scrollTop = 5900;
    fireEvent.scroll(fastList);
    await waitFor(() => expect(option('Item 200')).toBeInTheDocument());
  });

  test('Home, End, PageUp, and PageDown navigate virtualized options and skip disabled ones', async () => {
    const options = many(1000);
    options[999] = { ...options[999]!, disabled: true };
    const { user, field, unmount } = renderPicker({
      options,
      searchable: false,
    });

    await user.click(field);
    await listbox();
    await user.keyboard('{ArrowDown}{End}');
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
    unmount();

    const { user: disUser, field: disField } = renderPicker({
      options: withDisabled(),
      searchable: false,
    });
    await disUser.click(disField);
    await listbox();
    await disUser.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(option('Item 2')).toHaveAttribute('data-active-item'),
    );
    // Without layout a page is one option, and all in it are disabled.
    await disUser.keyboard('{PageDown}');
    await waitFor(() =>
      expect(option('Item 7')).toHaveAttribute('data-active-item'),
    );
    await disUser.keyboard('{PageUp}');
    await waitFor(() =>
      expect(option('Item 2')).toHaveAttribute('data-active-item'),
    );
    // Nothing enabled above: it stays.
    await disUser.keyboard('{PageUp}');
    expect(option('Item 2')).toHaveAttribute('data-active-item');
  });

  test('PageDown and PageUp without an active option jump to the first enabled option', async () => {
    for (const key of ['PageDown', 'PageUp'] as const) {
      const { user, field, unmount } = renderPicker({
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
        expect(option('Item 2'), key).toHaveAttribute('data-active-item'),
      );
      unmount();
    }
  });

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
  test('sheet closes via backdrop, close button, or header swipe and restores focus', async () => {
    const user = userEvent.setup();
    render(<Picker label="Fruit" sheet options={fruits} />);
    const field = screen.getByRole('combobox', { name: 'Fruit' });

    await user.click(field);
    const dialog = await screen.findByRole('dialog', { name: 'Fruit' });
    expect(within(dialog).getByText('Fruit')).toBeInTheDocument();
    // Ariakit adds a hidden "Dismiss popup" button when there is none.
    expect(screen.queryByRole('button', { name: 'Dismiss popup' })).toBeNull();

    const backdrop = document.querySelector<HTMLElement>('[data-backdrop]');
    expect(backdrop).not.toBeNull();
    await user.click(backdrop!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(field).toHaveFocus());

    await user.click(field);
    const reopened = await screen.findByRole('dialog', { name: 'Fruit' });
    await user.click(within(reopened).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(field).toHaveFocus());

    await user.click(field);
    const swipeDialog = await screen.findByRole('dialog');
    const header = within(swipeDialog).getByText('Fruit').parentElement!;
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

  test('sheet derives accessible name from label, aria-label, or aria-labelledby', async () => {
    const user = userEvent.setup();

    const { unmount: unmountAriaLabel } = render(
      <Picker aria-label="Fruit" sheet options={fruits} />,
    );
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    expect(
      await screen.findByRole('dialog', { name: 'Fruit' }),
    ).toBeInTheDocument();
    unmountAriaLabel();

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

  test('sheet avoids focusing search on touch tap and adjusts for visualViewport keyboard inset', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <Picker label="Fruit" sheet searchable options={fruits} />,
    );
    const field = screen.getByRole('combobox', { name: 'Fruit' });
    // A real tap also focuses the field.
    act(() => field.focus());
    fireEvent.pointerDown(field, { pointerType: 'touch' });
    fireEvent.click(field);
    const search = await screen.findByRole('combobox', { name: 'Search' });
    await user.unhover(field);
    expect(search).not.toHaveFocus();
    expect(field).toHaveFocus();
    unmount();

    // Ariakit listens to the viewport too.
    const listeners: Record<string, (() => void)[]> = {};
    const viewport = {
      height: window.innerHeight,
      offsetTop: 0,
      addEventListener: (type: string, listener: () => void) => {
        (listeners[type] ??= []).push(listener);
      },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('visualViewport', viewport);
    try {
      render(<Picker label="Fruit" sheet options={fruits} />);
      await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog.style.marginBottom).toBe('0px');

      viewport.height = window.innerHeight - 300;
      act(() => listeners.resize?.forEach((listener) => listener()));
      expect(dialog.style.marginBottom).toBe('300px');
      expect(dialog.style.getPropertyValue('--Picker-keyboard-inset')).toBe(
        '300px',
      );

      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(viewport.removeEventListener).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('in a portal', () => {
  // The popup around the list.
  const findPopup = async () =>
    (await listbox()).closest<HTMLElement>('[data-dialog]')!;
  const waitForPopupClose = () =>
    waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  test('portals outside Panel, inherits ThemeScope as a sheet, and handles native <dialog> hosting', async () => {
    const user = userEvent.setup();
    const { unmount: unmountPanel } = render(
      <Panel data-testid="panel">
        <Picker label="Fruit" sheet={false} options={fruits} />
      </Panel>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const panelPopup = await findPopup();
    expect(screen.getByTestId('panel')).not.toContainElement(panelPopup);
    expect(panelPopup.parentElement).not.toHaveStyle({ position: 'fixed' });
    unmountPanel();

    const { unmount: unmountTheme } = render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
      >
        <Picker label="Fruit" sheet options={fruits} />
      </ThemeScope>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    const sheetPopup = await findPopup();
    expect(screen.getByTestId('scope')).not.toContainElement(sheetPopup);
    expect(sheetPopup.style.getPropertyValue('--colors-surface')).toBe(
      '#06131c',
    );
    unmountTheme();

    // Searchable list inside a native <dialog>: fixed positioning, search focus, Escape layering.
    const { unmount: unmountSearchDialog } = render(
      <dialog open data-testid="native" lang="nb">
        <Picker label="Fruit" sheet={false} searchable options={fruits} />
      </dialog>,
    );
    const nativeSearch = watchDialogEscape(screen.getByTestId('native'));
    const searchField = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(searchField);
    const searchPopup = await findPopup();
    expect(screen.getByTestId('native')).toContainElement(searchPopup);
    expect(searchPopup.parentElement).toHaveStyle({ position: 'fixed' });
    expect(searchPopup).toHaveAttribute('lang', 'nb');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Search' })).toHaveFocus(),
    );
    await user.keyboard('{Escape}');
    await waitForPopupClose();
    await waitFor(() => expect(searchField).toHaveFocus());
    expect(nativeSearch.closed).toEqual([false]);
    await user.keyboard('{Escape}');
    expect(nativeSearch.closed).toEqual([false, true]);
    unmountSearchDialog();

    // Sheet inside a native <dialog>: Escape closes only the sheet and un-inerts siblings.
    render(
      <dialog open data-testid="native">
        <Picker label="Fruit" sheet options={fruits} />
        <button>Save</button>
      </dialog>,
    );
    const nativeSheet = watchDialogEscape(screen.getByTestId('native'));
    const sheetField = screen.getByRole('combobox', { name: 'Fruit' });
    await user.click(sheetField);
    const sheet = await screen.findByRole('dialog', { name: 'Fruit' });
    expect(screen.getByTestId('native')).toContainElement(sheet);
    expect(sheet.closest('[inert]')).toBeNull();
    await user.keyboard('{Escape}');
    await waitForPopupClose();
    expect(nativeSheet.closed).toEqual([false]);
    await waitFor(() => expect(sheetField).toHaveFocus());
    expect(
      screen.getByRole('button', { name: 'Save' }).closest('[inert]'),
    ).toBeNull();
  });

  test('nests inside a Popover in a native <dialog> with layered Escape closing', async () => {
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

  test('portals into native <dialog> across shadow roots, slots, and createPortal', async () => {
    const user = userEvent.setup();

    // 1. Inside a web component inside a <dialog>.
    const dialog = document.createElement('dialog');
    dialog.open = true;
    const host = document.createElement('div');
    dialog.append(host);
    document.body.append(dialog);
    onTestFinished(() => dialog.remove());
    const container = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(container);
    const { unmount: unmountShadow } = render(
      <Picker label="Fruit" sheet={false} options={fruits} />,
      { container },
    );
    await user.click(
      within(container).getByRole('combobox', { name: 'Fruit' }),
    );
    await waitFor(() =>
      expect(dialog.querySelector('[role=listbox]')).not.toBeNull(),
    );
    unmountShadow();
    dialog.remove();

    // 2. Inside the slot of a <dialog> in a web component.
    const slotHost = document.createElement('div');
    const shadow = slotHost.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<dialog open><slot></slot></dialog>';
    const slotContainer = document.createElement('div');
    slotHost.append(slotContainer);
    document.body.append(slotHost);
    onTestFinished(() => slotHost.remove());
    const { unmount: unmountSlot } = render(
      <Picker label="Fruit" sheet={false} options={fruits} />,
      { container: slotContainer },
    );
    const slotField = within(slotContainer).getByRole('combobox', {
      name: 'Fruit',
    });
    await user.click(slotField);
    const shadowDialog = shadow.querySelector('dialog')!;
    await waitFor(() =>
      expect(shadowDialog.querySelector('[role=listbox]')).not.toBeNull(),
    );
    await user.click(
      within(shadowDialog).getByRole('option', { name: 'Banana' }),
    );
    expect(slotField).toHaveTextContent('Banana');
    unmountSlot();
    slotHost.remove();

    // 3. Inside a <dialog> that createPortal put on document.body from a Popover.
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
