import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { onTestFinished } from 'vitest';

import { Combobox } from './Combobox';
import { Modal } from './Modal';
import { watchDialogEscape } from './testDialogEscape';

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

test('<Combobox /> places the list fixed, so a Card does not clip it', async () => {
  const user = userEvent.setup();
  render(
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

test.each([
  ['Malmo', 'Malmö'],
  ['cafe', 'Café'],
  ['CAFÉ', 'café'],
  ['sao paulo', 'São Paulo'],
  ['alesund', 'Ålesund'],
  // Phones put a space after a word from the keyboard.
  ['malmö ', 'Malmö'],
])(
  '<Combobox /> search ignores accents and spaces around: "%s" finds %s',
  async (value, found) => {
    render(
      <Combobox
        suggestions={[found, 'Tromsø', 'Oslo']}
        onChange={() => {}}
        value={value}
      />,
    );
    await userEvent.click(screen.getByRole('combobox'));

    expect(screen.getByRole('option', { name: found })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Oslo' })).toBeNull();
  },
);

test('<Combobox /> ø is a letter of its own, not an o', async () => {
  render(
    <Combobox suggestions={['Tromsø']} onChange={() => {}} value="Tromso" />,
  );
  await userEvent.click(screen.getByRole('combobox'));

  expect(screen.queryByRole('option', { name: 'Tromsø' })).toBeNull();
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

test('<Combobox /> does not load async suggestions while closed, disabled or readOnly', async () => {
  const suggestions = vi.fn(async () => ['kiwi']);
  const { rerender } = render(
    <Combobox suggestions={suggestions} onChange={() => {}} value="" />,
  );

  await act(async () => {});

  expect(suggestions).not.toHaveBeenCalled();

  rerender(
    <Combobox
      suggestions={suggestions}
      onChange={() => {}}
      value=""
      disabled
    />,
  );
  await act(async () => {});

  expect(suggestions).not.toHaveBeenCalled();

  rerender(
    <Combobox
      suggestions={suggestions}
      onChange={() => {}}
      value=""
      readOnly
    />,
  );
  await userEvent.click(screen.getByRole('combobox'));

  expect(suggestions).not.toHaveBeenCalled();
});

test('<Combobox /> keeps async suggestions while loading, ignores aborted responses, and clears on error', async () => {
  const user = userEvent.setup();
  let rejectNext: ((error: Error) => void) | undefined;
  let resolveNext: ((items: string[]) => void) | undefined;
  let resolveSlow: ((items: string[]) => void) | undefined;
  const suggestions = vi.fn(
    (search: string) =>
      new Promise<string[]>((resolve, reject) => {
        if (search === 'a') {
          resolve(['apple']);
          return;
        }
        if (search === 'b') {
          resolveSlow = resolve;
          rejectNext = reject;
          return;
        }
        resolveNext = resolve;
      }),
  );

  function Field() {
    const [value, setValue] = useState('a');
    return (
      <Combobox
        label="Fruit"
        suggestions={suggestions}
        value={value}
        onChange={setValue}
      />
    );
  }

  render(<Field />);
  const input = screen.getByRole('combobox', { name: 'Fruit' });
  await user.click(input);

  expect(await screen.findByRole('option', { name: 'apple' })).toBeVisible();

  await user.clear(input);
  await user.type(input, 'b');

  // Previous results stay shown while the next search loads, avoiding a
  // flicker to only the "Create" option on every keystroke.
  expect(screen.getByRole('option', { name: 'apple' })).toBeVisible();

  await waitFor(() => expect(rejectNext).toBeDefined());
  act(() => rejectNext!(new Error('network')));

  await waitFor(() =>
    expect(screen.queryByRole('option', { name: 'apple' })).toBeNull(),
  );

  await user.type(input, 'a');
  await waitFor(() =>
    expect(suggestions).toHaveBeenLastCalledWith('ba', expect.anything()),
  );
  act(() => resolveNext!(['banana']));

  expect(await screen.findByRole('option', { name: 'banana' })).toBeVisible();

  // An aborted earlier request resolving late must not overwrite newer data.
  act(() => resolveSlow!(['blueberry']));
  await act(async () => {});

  expect(screen.getByRole('option', { name: 'banana' })).toBeVisible();
  expect(screen.queryByRole('option', { name: 'blueberry' })).toBeNull();
});

test('<Combobox /> clears old async suggestions when reopening with a different value', async () => {
  const user = userEvent.setup();
  let resolveEmpty: ((items: string[]) => void) | undefined;
  const suggestions = vi.fn(
    (search: string) =>
      new Promise<string[]>((resolve) => {
        if (search === 'ap') {
          resolve(['apple']);
          return;
        }
        resolveEmpty = resolve;
      }),
  );

  function TagField() {
    const [value, setValue] = useState('ap');
    return (
      <Combobox
        label="Fruit"
        suggestions={suggestions}
        value={value}
        onChange={(next) => setValue(next === 'apple' ? '' : next)}
      />
    );
  }

  render(<TagField />);
  const input = screen.getByRole('combobox', { name: 'Fruit' });
  input.checkVisibility = () => true;

  await user.click(input);
  await user.click(await screen.findByRole('option', { name: 'apple' }));

  expect(input).toHaveValue('');

  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  // Reopen after value changed while closed: old "ap" results must not show.
  await user.click(input);

  expect(screen.queryByRole('option', { name: 'apple' })).toBeNull();

  await waitFor(() => expect(resolveEmpty).toBeDefined());
  act(() => resolveEmpty!(['banana']));

  expect(await screen.findByRole('option', { name: 'banana' })).toBeVisible();
});

test.each([
  ['a list', ['Oslo', 'Bergen', 'Oslo']],
  ['a function', async () => ['Oslo', 'Bergen', 'Oslo']],
])(
  '<Combobox /> shows a suggestion once when %s has it twice',
  async (_, suggestions) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => error.mockRestore());
    render(<Combobox suggestions={suggestions} onChange={() => {}} value="" />);
    await userEvent.click(screen.getByRole('combobox'));

    await screen.findByRole('option', { name: 'Bergen' });

    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['Oslo', 'Bergen']);
    // React warns about two children with the same key.
    expect(error).not.toHaveBeenCalled();
  },
);

test('<Combobox /> a function gets the text with its accents', async () => {
  const suggestions = vi.fn(async () => ['Café']);
  render(<Combobox suggestions={suggestions} onChange={() => {}} value="Ca" />);
  await userEvent.click(screen.getByRole('combobox'));

  expect(
    await screen.findByRole('option', { name: 'Café' }),
  ).toBeInTheDocument();
  expect(suggestions).toHaveBeenCalledWith('Ca', expect.anything());
});

test('<Combobox /> calls onChange when the user types', async () => {
  const onChange = vi.fn();
  render(<Combobox suggestions={[]} onChange={onChange} value="" />);

  await userEvent.type(screen.getByRole('combobox'), 'k');

  expect(onChange).toHaveBeenCalledWith('k');
});

test('<Combobox /> shows at most 50 suggestions', async () => {
  const user = userEvent.setup();
  const suggestions = Array.from({ length: 3000 }, (_, i) => `Item ${i}`);
  render(
    <>
      <Combobox suggestions={suggestions} onChange={() => {}} value="" />
      <button type="button">Elsewhere</button>
    </>,
  );

  // Nothing next to the field before it has focus.
  expect(screen.queryByRole('status')).toBeNull();

  // With focus, the status is there, empty, before the list opens. Screen
  // readers read a live region when its text changes, not when it shows up.
  await user.tab();

  expect(screen.getByRole('status')).toHaveTextContent('');

  await user.click(screen.getByRole('combobox'));

  expect(screen.getAllByRole('option')).toHaveLength(50);
  // Shown in the list, and read by screen readers from the status.
  expect(
    screen.getAllByText('2,950 more. Type to narrow the list.'),
  ).toHaveLength(2);
  expect(screen.getByRole('status')).toHaveTextContent(
    '2,950 more. Type to narrow the list.',
  );

  await user.keyboard('{Escape}');

  expect(screen.getByRole('status')).toHaveTextContent('');

  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));

  expect(screen.queryByRole('status')).toBeNull();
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

test('<Combobox /> passes form and HTML props to the default input', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLInputElement>();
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
        ref={ref}
        onBlur={onBlur}
      />
      <p id="city-help">Where you live</p>
    </form>,
  );

  const combobox = screen.getByRole('combobox', { name: 'City' });

  expect(combobox).toBe(ref.current);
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

test('<Combobox disabled /> does not open the list', async () => {
  // A disabled field takes no pointer events. Click it anyway.
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <Combobox
      suggestions={['Oslo']}
      onChange={() => {}}
      value=""
      label="City"
      disabled
    />,
  );

  const combobox = screen.getByRole('combobox', { name: 'City' });

  expect(combobox).toBeDisabled();

  await user.click(combobox);

  expect(screen.queryByRole('listbox')).toBeNull();
  expect(combobox).toHaveAttribute('aria-expanded', 'false');
});

test.each([
  ['readOnly on Combobox', { readOnly: true }, {}],
  ['your own read-only input', {}, { readOnly: true }],
  ['your own disabled input', {}, { disabled: true }],
])(
  '<Combobox /> with %s does not open the list or change the text',
  async (_, comboboxProps, inputProps) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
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

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(combobox).toHaveValue('Oslo');
    expect(onChange).not.toHaveBeenCalled();
  },
);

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
  // Seen first, and read after the key press, as the list stops it.
  const presses: KeyboardEvent[] = [];
  const watch = (e: KeyboardEvent) => presses.push(e);
  window.addEventListener('keydown', watch, true);
  onTestFinished(() => window.removeEventListener('keydown', watch, true));
  const prevented = () => presses.map((e) => e.defaultPrevented);

  await user.keyboard('{Escape}');

  expect(prevented()).toEqual([true]);

  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  expect(input).toHaveValue('k');

  // The second Escape clears the text, and nothing above acts on it too.
  await user.keyboard('{Escape}');
  await waitFor(() => expect(input).toHaveValue(''));

  expect(prevented()).toEqual([true, true]);

  // With nothing to close or clear, Escape is left to others.
  await user.keyboard('{Escape}');

  expect(prevented()).toEqual([true, true, false]);

  // Typing after the clear opens the list again.
  await user.keyboard('k');

  expect(await screen.findByRole('listbox')).toBeInTheDocument();
});

test('<Combobox /> onKeyDown can keep the list and the text on Escape', async () => {
  const user = userEvent.setup();
  const seen: boolean[] = [];
  function Stateful() {
    const [value, setValue] = useState('');
    return (
      <Combobox
        label="Fruit"
        suggestions={['kiwi', 'kale']}
        value={value}
        onChange={setValue}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            seen.push(event.defaultPrevented);
            event.preventDefault();
          }
        }}
      />
    );
  }
  render(<Stateful />);
  const input = screen.getByRole('combobox', { name: 'Fruit' });

  await user.type(input, 'k');

  expect(await screen.findByRole('listbox')).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  // The handler gets the key before the list acts on it.
  expect(seen).toEqual([false]);
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  expect(input).toHaveAttribute('aria-expanded', 'true');
  expect(input).toHaveValue('k');
});

test.each([
  ['stopPropagation', false],
  ['preventDefault', true],
])(
  '<Combobox /> in a native <dialog>: Escape after an onKeyDown with %s',
  async (_, prevent) => {
    const user = userEvent.setup();
    function Stateful() {
      const [value, setValue] = useState('');
      return (
        <Combobox
          label="Fruit"
          suggestions={['kiwi', 'kale']}
          value={value}
          onChange={setValue}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              if (prevent) {
                event.preventDefault();
              }
            }
          }}
        />
      );
    }
    render(
      <dialog open data-testid="native">
        <Stateful />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const input = screen.getByRole('combobox', { name: 'Fruit' });

    await user.type(input, 'k');

    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    // Only the list closes, or nothing when the user prevented it.
    expect(native.closed).toEqual([false]);
    expect(input).toHaveAttribute('aria-expanded', String(prevent));
    expect(input).toHaveValue('k');
  },
);

test.each([
  ['closes the list', false],
  ['keeps the list when onKeyDown prevents it', true],
])(
  '<Combobox /> Escape with a marked suggestion does not reach a parent, and %s',
  async (_, prevent) => {
    const user = userEvent.setup();
    // Like the menu of ResponsiveSidebarApp: it closes on an Escape that
    // nothing else took.
    const parentEscapes: EventTarget[] = [];
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        parentEscapes.push(event.target!);
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);
    onTestFinished(() =>
      window.removeEventListener('keydown', onWindowKeyDown),
    );
    function Stateful() {
      const [value, setValue] = useState('');
      return (
        <Combobox
          label="Fruit"
          suggestions={['kiwi', 'kale']}
          value={value}
          onChange={setValue}
          onKeyDown={(event) => {
            if (prevent && event.key === 'Escape') {
              event.preventDefault();
            }
          }}
        />
      );
    }
    render(<Stateful />);
    const input = screen.getByRole('combobox', { name: 'Fruit' });
    // jsdom has no checkVisibility. Without it, Ariakit moves focus to the
    // marked suggestion, where a browser keeps it in the input.
    input.checkVisibility = () => true;

    await user.type(input, 'k');

    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}');

    expect(input).toHaveFocus();

    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant'));
    await user.keyboard('{Escape}');
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(parentEscapes).toEqual([]);
    expect(input).toHaveAttribute('aria-expanded', String(prevent));
    expect(input).toHaveValue('k');
  },
);

test('<Combobox /> keeps the list open on Escape during IME composition', async () => {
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

  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(screen.getByRole('listbox')).toBeInTheDocument();
  expect(input).toHaveValue('k');
});

// Chrome and Firefox mark the key that ends the composing. Safari only gives
// it keyCode 229.
describe.each([{ isComposing: true }, { keyCode: 229 }])(
  '<Combobox /> with a key of an input method (%o)',
  (composing) => {
    test.each([
      ['a suggestion', 'ap', 'Apple'],
      ['the create option', 'apx', 'apx'],
    ])('does not choose %s', async (_name, text, chosen) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const onSubmit = vi.fn();
      function Stateful() {
        const [value, setValue] = useState('');
        return (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            <Combobox
              label="Fruit"
              suggestions={['Apple', 'Apricot']}
              value={value}
              onChange={(next) => {
                onChange(next);
                setValue(next);
              }}
            />
          </form>
        );
      }
      render(<Stateful />);
      const input = screen.getByRole('combobox', { name: 'Fruit' });
      // As in a browser, focus stays in the input.
      input.checkVisibility = () => true;
      await user.type(input, text);
      await screen.findByRole('listbox');
      await user.keyboard('{ArrowDown}');
      await waitFor(() =>
        expect(input).toHaveAttribute('aria-activedescendant'),
      );
      const active = input.getAttribute('aria-activedescendant');
      onChange.mockClear();

      fireEvent.keyDown(input, { key: 'ArrowDown', ...composing });
      fireEvent.keyDown(input, { key: 'Enter', ...composing });
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(onChange).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(input).toHaveAttribute('aria-activedescendant', active);

      await user.keyboard('{Enter}');

      expect(input).toHaveValue(chosen);

      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    });
  },
);

test('<Combobox /> in a Modal: Escape closes the list, clears the text, then closes the Modal', async () => {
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

  await user.type(input, 'o');

  expect(await screen.findByRole('listbox')).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

  expect(input).toHaveValue('o');
  expect(onDismiss).not.toHaveBeenCalled();

  // Clearing the text does not open the list again.
  await user.keyboard('{Escape}');

  expect(input).toHaveValue('');

  await act(() => new Promise((resolve) => setTimeout(resolve, 150)));

  expect(screen.queryByRole('listbox')).toBeNull();
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(onDismiss).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');

  expect(onDismiss).toHaveBeenCalledTimes(1);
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

test('<Combobox /> does not open an empty list', async () => {
  const user = userEvent.setup();
  render(
    <Combobox label="Fruit" suggestions={[]} onChange={() => {}} value="" />,
  );
  const input = screen.getByRole('combobox', { name: 'Fruit' });

  await user.click(input);
  await act(async () => {});

  expect(screen.queryByRole('listbox')).toBeNull();
  expect(input).toHaveAttribute('aria-expanded', 'false');
});

test('<Combobox /> opens the list when suggestions arrive while focused', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Combobox label="Fruit" suggestions={[]} onChange={() => {}} value="" />,
  );
  await user.click(screen.getByRole('combobox', { name: 'Fruit' }));

  expect(screen.queryByRole('listbox')).toBeNull();

  rerender(
    <Combobox
      label="Fruit"
      suggestions={['kiwi']}
      onChange={() => {}}
      value=""
    />,
  );

  expect(await screen.findByRole('option', { name: 'kiwi' })).toBeVisible();
});

test('<Combobox /> leaves out the create option when the text is a suggestion', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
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

  rerender(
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

test('<Combobox /> does not open when suggestions arrive after the user left', async () => {
  const user = userEvent.setup();
  const onBlur = vi.fn();
  const { rerender } = render(
    <Combobox suggestions={[]} onChange={() => {}} value="">
      <input aria-label="Fruit" onBlur={onBlur} />
    </Combobox>,
  );
  await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
  await user.tab();

  expect(onBlur).toHaveBeenCalled();

  rerender(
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
});

test('<Combobox /> closes the list when the user leaves', async () => {
  const user = userEvent.setup();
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

describe('<Combobox /> in a fieldset that is disabled while it is open', () => {
  const renderOpen = async () => {
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <Combobox
          label="Fruit"
          suggestions={['Apple', 'Banana']}
          value=""
          onChange={onChange}
        />
      </fieldset>,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await screen.findByRole('listbox');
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
    const banana = screen.getByRole('option', { name: 'Banana' });
    // Before the list sees it and closes.
    act(() => {
      fieldset.disabled = true;
      fireEvent.click(banana);
    });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

    expect(onChange).not.toHaveBeenCalled();
  });
});

test('<Combobox /> calls the onKeyDownCapture it is given', async () => {
  const user = userEvent.setup();
  const onKeyDownCapture = vi.fn();
  render(
    <Combobox
      label="Fruit"
      suggestions={['kiwi']}
      value=""
      onChange={() => {}}
      onKeyDownCapture={onKeyDownCapture}
    />,
  );

  await user.type(screen.getByRole('combobox', { name: 'Fruit' }), 'k');

  expect(onKeyDownCapture).toHaveBeenCalledWith(
    expect.objectContaining({ key: 'k' }),
  );
});
