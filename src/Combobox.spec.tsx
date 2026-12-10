import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { Combobox } from './Combobox';
import { Modal } from './Modal';

test('<Combobox /> opens the list, updates suggestions, caps at 50, calls onChange, and omits create option on exact match', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender, unmount } = render(
    <Combobox
      suggestions={['apple']}
      onChange={onChange}
      value="a"
      placeholder="Search"
    />,
  );

  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  const combobox = await screen.findByRole('combobox');
  await user.click(combobox);
  expect(screen.queryByRole('listbox')).toBeInTheDocument();
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain(
    'apple',
  );

  rerender(
    <Combobox
      suggestions={['apple', 'avocado']}
      onChange={onChange}
      value="a"
    />,
  );
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain(
    'avocado',
  );
  await user.type(combobox, 'k');
  expect(onChange).toHaveBeenCalledWith('ak');
  // Let Ariakit finish the update it starts after the new list.
  await act(async () => {});
  unmount();

  const many = Array.from({ length: 3000 }, (_, i) => `Item ${i}`);
  const { unmount: unmountMany } = render(
    <Combobox suggestions={many} onChange={() => {}} value="" />,
  );
  await user.click(screen.getByRole('combobox'));
  expect(screen.getAllByRole('option')).toHaveLength(50);
  expect(
    screen.getByText('2,950 more. Type to narrow the list.'),
  ).toBeInTheDocument();
  unmountMany();

  const { rerender: rerenderCreate } = render(
    <Combobox
      suggestions={['Apple', 'Apricot']}
      onChange={() => {}}
      value="apple"
    />,
  );
  await user.click(screen.getByRole('combobox'));
  expect(
    (await screen.findAllByRole('option')).map((o) => o.textContent),
  ).toEqual(['Apple']);

  rerenderCreate(
    <Combobox
      suggestions={['Apple', 'Apricot']}
      onChange={() => {}}
      value="ap"
    />,
  );
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Apple',
    'Apricot',
    'Use ap',
  ]);
  await act(async () => {});
});

test('<Combobox /> places the list fixed at the input box inside its parent container', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <div data-testid="card" style={{ overflow: 'hidden' }}>
      <Combobox suggestions={['Oslo', 'Bergen']} onChange={() => {}} value="" />
    </div>,
  );

  await user.click(screen.getByRole('combobox'));
  const listbox = await screen.findByRole('listbox');
  // Fixed, so `overflow: hidden` on the Card does not cut it off.
  expect(listbox.parentElement).toHaveStyle({ position: 'fixed' });
  // Still inside the parent, so it keeps the colors of a ThemeScope and
  // stays in a modal <dialog> that makes the rest of the page inert.
  expect(screen.getByTestId('card')).toContainElement(listbox);
  unmount();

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

test('<Combobox /> search ignores accents while keeping ø distinct from o', async () => {
  const user = userEvent.setup();
  const accentCases: Array<[string, string]> = [
    ['Malmo', 'Malmö'],
    ['cafe', 'Café'],
    ['CAFÉ', 'café'],
    ['sao paulo', 'São Paulo'],
    ['alesund', 'Ålesund'],
  ];

  for (const [value, found] of accentCases) {
    const { unmount } = render(
      <Combobox
        suggestions={[found, 'Tromsø', 'Oslo']}
        onChange={() => {}}
        value={value}
      />,
    );
    await user.click(screen.getByRole('combobox'));
    expect(
      screen.getByRole('option', { name: found }),
      `${value} should find ${found}`,
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Oslo' }),
      `${value} should exclude Oslo`,
    ).toBeNull();
    unmount();
  }

  render(
    <Combobox suggestions={['Tromsø']} onChange={() => {}} value="Tromso" />,
  );
  await user.click(screen.getByRole('combobox'));
  expect(screen.queryByRole('option', { name: 'Tromsø' })).toBeNull();
});

test('<Combobox /> loads suggestions from a function with the original accented text', async () => {
  const user = userEvent.setup();
  const suggestions = vi.fn(async (search: string) =>
    ['kiwi', 'kale'].filter((x) => x.startsWith(search)),
  );
  const { unmount } = render(
    <Combobox suggestions={suggestions} onChange={() => {}} value="ki" />,
  );
  await user.click(screen.getByRole('combobox'));

  expect(
    await screen.findByRole('option', { name: 'kiwi' }),
  ).toBeInTheDocument();
  expect(suggestions).toHaveBeenCalledWith('ki', expect.anything());
  unmount();

  const accentedSuggestions = vi.fn(async () => ['Café']);
  render(
    <Combobox
      suggestions={accentedSuggestions}
      onChange={() => {}}
      value="Ca"
    />,
  );
  await user.click(screen.getByRole('combobox'));
  expect(
    await screen.findByRole('option', { name: 'Café' }),
  ).toBeInTheDocument();
  expect(accentedSuggestions).toHaveBeenCalledWith('Ca', expect.anything());
});

test('<Combobox /> supports a custom input child and forwards form and HTML props to the default input', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <Combobox suggestions={['Oslo']} onChange={() => {}} value="">
      <input aria-label="City" />
    </Combobox>,
  );

  await user.click(screen.getByRole('combobox', { name: 'City' }));
  expect(await screen.findByRole('option', { name: 'Oslo' })).toBeVisible();
  unmount();

  const onBlur = vi.fn();
  render(
    <form aria-label="Address">
      <Combobox
        suggestions={['Oslo']}
        onChange={() => {}}
        value=""
        label="City"
        id="city"
        name="city"
        required
        aria-describedby="city-help"
        className="custom"
        style={{ minWidth: 100 }}
        onBlur={onBlur}
      />
      <p id="city-help">Where you live</p>
    </form>,
  );

  const combobox = screen.getByRole('combobox', { name: 'City' });
  expect(combobox).toHaveAttribute('id', 'city');
  expect(combobox).toHaveAttribute('name', 'city');
  expect(combobox).toBeRequired();
  expect(combobox).toHaveAccessibleDescription('Where you live');
  // Like on Input, className and style go on the field's outer box.
  const box = document.getElementById('city-container');
  expect(box).toHaveClass('custom');
  expect(box).toHaveStyle({ minWidth: '100px' });

  await user.click(combobox);
  await user.tab();
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('<Combobox /> does not open or change when disabled or readOnly, including custom inputs', async () => {
  // A disabled field takes no pointer events. Click it anyway.
  const pointerUser = userEvent.setup({ pointerEventsCheck: 0 });
  const { unmount } = render(
    <Combobox
      suggestions={['Oslo']}
      onChange={() => {}}
      value=""
      label="City"
      disabled
    />,
  );
  const disabledCombobox = screen.getByRole('combobox', { name: 'City' });
  expect(disabledCombobox).toBeDisabled();
  await pointerUser.click(disabledCombobox);
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(disabledCombobox).toHaveAttribute('aria-expanded', 'false');
  unmount();

  const user = userEvent.setup();
  const cases: Array<
    [string, { readOnly?: boolean }, { readOnly?: boolean; disabled?: boolean }]
  > = [
    ['readOnly on Combobox', { readOnly: true }, {}],
    ['your own read-only input', {}, { readOnly: true }],
    ['your own disabled input', {}, { disabled: true }],
  ];
  for (const [label, comboboxProps, inputProps] of cases) {
    const onChange = vi.fn();
    const { unmount: unmountCase } = render(
      <Combobox
        suggestions={['Oslo', 'Bergen']}
        onChange={onChange}
        value="Oslo"
        {...comboboxProps}
      >
        <input aria-label="City" {...inputProps} />
      </Combobox>,
    );
    const combobox = screen.getByRole('combobox', { name: 'City' });

    await user.click(combobox);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryByRole('listbox'), label).toBeNull();
    expect(combobox, label).toHaveValue('Oslo');
    expect(onChange, label).not.toHaveBeenCalled();
    unmountCase();
  }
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

test('<Combobox /> keeps focus in the default input after arrow keys and pointer selection', async () => {
  // jsdom has no layout. Ariakit only moves focus to elements that take up
  // room on the screen.
  Element.prototype.scrollIntoView = vi.fn();
  const rectSpy = vi
    .spyOn(HTMLElement.prototype, 'getClientRects')
    .mockImplementation(
      () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
    );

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

  try {
    const user = userEvent.setup();
    const { unmount } = render(<Stateful />);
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
    unmount();

    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    const secondInput = screen.getByRole('combobox', { name: 'Fruit' });

    await user.type(secondInput, 'ap');
    await user.click(await screen.findByRole('option', { name: 'apricot' }));

    expect(onChange).toHaveBeenLastCalledWith('apricot');
    expect(secondInput).toHaveFocus();
  } finally {
    rectSpy.mockRestore();
  }
});

test('<Combobox /> manages open state across empty lists, async arrival, and blur', async () => {
  const user = userEvent.setup();
  const { rerender, unmount } = render(
    <Combobox label="Fruit" suggestions={[]} onChange={() => {}} value="" />,
  );
  const input = screen.getByRole('combobox', { name: 'Fruit' });

  await user.click(input);
  await act(async () => {});
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(input).toHaveAttribute('aria-expanded', 'false');

  rerender(
    <Combobox
      label="Fruit"
      suggestions={['kiwi']}
      onChange={() => {}}
      value=""
    />,
  );
  expect(await screen.findByRole('option', { name: 'kiwi' })).toBeVisible();
  unmount();

  const onBlur = vi.fn();
  const { rerender: rerenderBlurred, unmount: unmountBlurred } = render(
    <Combobox suggestions={[]} onChange={() => {}} value="">
      <input aria-label="Fruit" onBlur={onBlur} />
    </Combobox>,
  );
  await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
  await user.tab();
  expect(onBlur).toHaveBeenCalled();

  rerenderBlurred(
    <Combobox suggestions={['kiwi']} onChange={() => {}} value="">
      <input aria-label="Fruit" onBlur={onBlur} />
    </Combobox>,
  );
  await act(async () => {});
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('combobox')).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  unmountBlurred();

  render(
    <>
      <Combobox
        label="Fruit"
        suggestions={['kiwi']}
        onChange={() => {}}
        value=""
      />
      <button>Next</button>
    </>,
  );
  await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
  expect(await screen.findByRole('listbox')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
});

test('<Combobox /> in a Modal picks a suggestion without closing the modal', async () => {
  // With onDismiss, a click outside the modal closes it. The list must
  // count as inside.
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  function City() {
    const [city, setCity] = useState('');
    return (
      <Modal title="Delivery" onDismiss={onDismiss}>
        <Combobox
          label="City"
          suggestions={['Oslo', 'Bergen']}
          value={city}
          onChange={setCity}
        />
      </Modal>
    );
  }
  render(<City />);

  const input = await screen.findByRole('combobox', { name: 'City' });
  // Picking an option sends focus back to the input. Ariakit only does that
  // for a visible input, and jsdom has no layout, so without this it warns
  // that the input can not take focus.
  input.checkVisibility = () => true;
  await user.click(input);
  await user.click(await screen.findByRole('option', { name: 'Bergen' }));

  expect(input).toHaveValue('Bergen');
  expect(input).toHaveFocus();
  expect(onDismiss).not.toHaveBeenCalled();
});
