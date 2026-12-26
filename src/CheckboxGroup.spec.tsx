import checkboxStyles from './Checkbox.module.scss';

import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { Checkbox } from './Checkbox';
import {
  CheckboxGroup,
  InlineCheckboxGroupLayout,
  StandardCheckboxGroupLayout,
  useCheckboxGroupState,
} from './CheckboxGroup';
import { HapticsProvider } from './haptics';
import { Switch } from './Switch';

test('a disabled option stays disabled inside an enabled group', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}}>
      <Checkbox value="cheese">Cheese</Checkbox>
      <Checkbox value="ham" disabled>
        Ham
      </Checkbox>
      <Switch value="extra" disabled>
        Extra
      </Switch>
    </CheckboxGroup>,
  );

  expect(screen.getByLabelText('Cheese')).toBeEnabled();
  expect(screen.getByLabelText('Ham')).toBeDisabled();
  expect(screen.getByLabelText('Extra')).toBeDisabled();
});

test('a disabled group disables all options', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}} disabled>
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByLabelText('Cheese')).toBeDisabled();
});

function StatefulGroup({
  as = StandardCheckboxGroupLayout,
}: {
  as?: typeof InlineCheckboxGroupLayout;
}) {
  const state = useCheckboxGroupState(['cheese']);
  return (
    <>
      <CheckboxGroup name="toppings" aria-label="Toppings" as={as} {...state}>
        <Checkbox value="cheese">Cheese</Checkbox>
        <Checkbox value="ham">Ham</Checkbox>
      </CheckboxGroup>
      <output>{state.value.join(',')}</output>
    </>
  );
}

test('checking and unchecking options updates the value', async () => {
  const user = userEvent.setup();
  render(<StatefulGroup />);

  expect(screen.getByRole('group', { name: 'Toppings' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('cheese');

  await user.click(screen.getByLabelText('Ham'));

  expect(screen.getByLabelText('Ham')).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('cheese,ham');

  await user.click(screen.getByLabelText('Cheese'));

  expect(screen.getByLabelText('Cheese')).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent(/^ham$/);
});

test('the inline layout shows the options in a group', () => {
  render(<StatefulGroup as={InlineCheckboxGroupLayout} />);

  expect(screen.getByRole('group', { name: 'Toppings' })).toContainElement(
    screen.getByLabelText('Ham'),
  );
});

test('an error marks the group', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}} error>
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByRole('group')).toHaveAttribute('data-error', 'true');
});

function TagFilter() {
  const state = useCheckboxGroupState();
  return (
    <>
      <CheckboxGroup
        variant="chips"
        name="tags"
        aria-label="Tags"
        className="filter"
        {...state}
      >
        <Checkbox value="vegan">Vegan (3)</Checkbox>
        <Checkbox value="cheap">Cheap</Checkbox>
      </CheckboxGroup>
      <output>{state.value.join(',')}</output>
    </>
  );
}

test('chips pick many, and pressing one again turns it off', async () => {
  const user = userEvent.setup();
  render(<TagFilter />);

  const group = screen.getByRole('group', { name: 'Tags' });

  expect(group).toHaveAttribute('data-variant', 'chips');
  expect(group).toHaveClass('filter');

  await user.click(screen.getByText('Vegan (3)'));
  await user.click(screen.getByText('Cheap'));

  expect(screen.getByRole('checkbox', { name: 'Vegan (3)' })).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('vegan,cheap');

  await user.click(screen.getByText('Vegan (3)'));

  expect(screen.getByRole('checkbox', { name: 'Vegan (3)' })).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent(/^cheap$/);
});

test('chips have no check box', () => {
  render(<TagFilter />);

  const label = screen.getByText('Cheap').closest('label')!;

  expect(label.querySelectorAll('span')).toHaveLength(1);
});

test('the group keeps the className in the normal variant', () => {
  render(
    <CheckboxGroup
      name="toppings"
      value={[]}
      onChange={() => {}}
      className="toppings"
    >
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByRole('group')).toHaveClass('toppings');
});

test.each(['normal', 'chips'] as const)(
  'options are invalid when the group has an error (%s)',
  (variant) => {
    const group = (error: boolean) => (
      <CheckboxGroup
        variant={variant}
        name="toppings"
        value={[]}
        onChange={() => {}}
        error={error}
      >
        <Checkbox value="cheese">Cheese</Checkbox>
        <Checkbox value="ham" error={false}>
          Ham
        </Checkbox>
        <Switch value="extra">Extra</Switch>
        <Switch value="large" error={false}>
          Large
        </Switch>
      </CheckboxGroup>
    );
    const { rerender } = render(group(true));

    expect(screen.getByLabelText('Cheese')).toBeInvalid();
    expect(screen.getByLabelText('Extra')).toBeInvalid();
    // The option's own prop wins over the group.
    expect(screen.getByLabelText('Ham')).toBeValid();
    expect(screen.getByLabelText('Large')).toBeValid();

    rerender(group(false));

    expect(screen.getByLabelText('Cheese')).toBeValid();
    expect(screen.getByLabelText('Extra')).toBeValid();
  },
);

test("an option's own onChange runs, and the group still updates", async () => {
  const user = userEvent.setup();
  const onGroupChange = vi.fn();
  const onCheese = vi.fn();
  const onExtra = vi.fn();
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={onGroupChange}>
      <Checkbox value="cheese" onChange={onCheese}>
        Cheese
      </Checkbox>
      <Switch value="extra" onChange={onExtra}>
        Extra
      </Switch>
    </CheckboxGroup>,
  );

  await user.click(screen.getByLabelText('Cheese'));

  expect(onCheese).toHaveBeenCalledTimes(1);
  expect(onGroupChange).toHaveBeenLastCalledWith(['cheese']);

  await user.click(screen.getByLabelText('Extra'));

  expect(onExtra).toHaveBeenCalledTimes(1);
  expect(onGroupChange).toHaveBeenLastCalledWith(['extra']);
});

test.each(['checkbox', 'switch'])(
  'a canceled uncontrolled %s click cannot undo a synchronous form reset',
  async (role) => {
    const Option = role === 'switch' ? Switch : Checkbox;
    const user = userEvent.setup();
    const onChange = vi.fn();
    let cancel = false;

    render(
      <form>
        <Option
          name="extras"
          value="wifi"
          onChange={onChange}
          onClick={(e) => {
            if (cancel) {
              e.preventDefault();
            }
          }}
        >
          Wi-Fi
        </Option>
      </form>,
    );
    const input = screen.getByLabelText<HTMLInputElement>('Wi-Fi');
    const label = input.labels![0];
    const form = input.form!;

    await user.click(label);

    expect(input).toBeChecked();

    // Both operations must happen in the same task, before microtasks run.
    cancel = true;
    await act(async () => {
      label.click();
      form.reset();
    });

    expect(input).not.toBeChecked();
    expect(new FormData(form).has('extras')).toBe(false);

    cancel = false;
    await user.click(label);

    expect(input).toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(new FormData(form).get('extras')).toBe('wifi');
  },
);

test.each([
  ['checkbox', 'onClick'],
  ['checkbox', 'onChange'],
  ['switch', 'onClick'],
  ['switch', 'onChange'],
])(
  'a canceled %s %s leaves the form and next click in sync',
  async (role, handler) => {
    const Option = role === 'switch' ? Switch : Checkbox;
    const user = userEvent.setup();
    const haptic = vi.fn();
    let cancel = true;

    const stop = (event: { preventDefault: () => void }) => {
      if (cancel) {
        event.preventDefault();
      }
    };

    function Options() {
      const group = useCheckboxGroupState();

      return (
        <form>
          <HapticsProvider haptic={haptic}>
            <CheckboxGroup name="extras" {...group}>
              <Option value="wifi" {...{ [handler]: stop }}>
                Wi-Fi
              </Option>
            </CheckboxGroup>
          </HapticsProvider>
        </form>
      );
    }

    render(<Options />);
    const input = screen.getByLabelText<HTMLInputElement>('Wi-Fi');
    const label = screen.getByText('Wi-Fi');

    await user.click(label);

    expect(input).toHaveAttribute('aria-checked', 'false');
    expect(input).not.toBeChecked();
    expect(new FormData(input.form!).has('extras')).toBe(false);
    expect(haptic).not.toHaveBeenCalled();

    cancel = false;
    await user.click(label);

    expect(input).toBeChecked();
    expect(input).toHaveAttribute('aria-checked', 'true');
    expect(new FormData(input.form!).get('extras')).toBe('wifi');

    cancel = true;
    await user.click(label);

    expect(input).toBeChecked();
    expect(input).toHaveAttribute('aria-checked', 'true');
    expect(haptic).toHaveBeenCalledTimes(role === 'switch' ? 1 : 0);
  },
);

test('an option can stop the group change with preventDefault', async () => {
  const user = userEvent.setup();
  const onGroupChange = vi.fn();
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={onGroupChange}>
      <Checkbox value="cheese" onChange={(e) => e.preventDefault()}>
        Cheese
      </Checkbox>
    </CheckboxGroup>,
  );

  await user.click(screen.getByLabelText('Cheese'));

  expect(onGroupChange).not.toHaveBeenCalled();
});

test('options with number values show as checked', async () => {
  const user = userEvent.setup();
  function Sizes() {
    const sizes = useCheckboxGroupState();
    return (
      <CheckboxGroup name="sizes" {...sizes}>
        <Checkbox value={1}>One</Checkbox>
        <Checkbox value={2}>Two</Checkbox>
      </CheckboxGroup>
    );
  }
  render(<Sizes />);
  const one = screen.getByRole('checkbox', { name: 'One' });
  const two = screen.getByRole('checkbox', { name: 'Two' });

  await user.click(one);
  await user.click(two);

  expect(one).toBeChecked();
  expect(two).toBeChecked();

  await user.click(one);

  expect(one).not.toBeChecked();
  expect(two).toBeChecked();
});

test('a number in the value checks the option with that value', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    // Not in the types, but JavaScript can pass it.
    <CheckboxGroup name="sizes" value={[1] as never} onChange={onChange}>
      <Checkbox value="1">One</Checkbox>
      <Checkbox value="2">Two</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByRole('checkbox', { name: 'One' })).toBeChecked();

  await user.click(screen.getByRole('checkbox', { name: 'One' }));

  expect(onChange).toHaveBeenLastCalledWith([]);
});

// On touch screens each row is 44px tall, and the `options` class drops the
// gap of the group, so the rows are not spread out more than the rest of the
// form.
test('the default layout marks its options for touch screens', () => {
  render(
    <CheckboxGroup
      name="toppings"
      aria-label="Toppings"
      value={[]}
      onChange={() => {}}
      className="mine"
    >
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByRole('group', { name: 'Toppings' })).toHaveClass(
    checkboxStyles.options,
    'mine',
  );
});

test('a layout of its own, a spacing of its own and chips keep their gap', () => {
  render(
    <>
      <CheckboxGroup
        name="days"
        aria-label="Days"
        value={[]}
        onChange={() => {}}
        as={InlineCheckboxGroupLayout}
      >
        <Checkbox value="mon">Mon</Checkbox>
      </CheckboxGroup>
      <CheckboxGroup
        name="extras"
        aria-label="Extras"
        value={[]}
        onChange={() => {}}
        as={StandardCheckboxGroupLayout}
        spacing="l"
      >
        <Checkbox value="cheese">Cheese</Checkbox>
      </CheckboxGroup>
      <CheckboxGroup
        name="sizes"
        aria-label="Sizes"
        value={[]}
        onChange={() => {}}
        variant="chips"
      >
        <Checkbox value="s">S</Checkbox>
      </CheckboxGroup>
    </>,
  );

  expect(screen.getByRole('group', { name: 'Days' })).not.toHaveClass(
    checkboxStyles.options,
  );
  expect(screen.getByRole('group', { name: 'Extras' })).not.toHaveClass(
    checkboxStyles.options,
  );
  expect(screen.getByRole('group', { name: 'Sizes' })).not.toHaveClass(
    checkboxStyles.options,
  );
});

// A group inside the default layout must not pass on the padding the
// default layout gives its switches on touch screens, so every group resets
// it.
test('every group, also with a layout of its own or chips, resets the row padding', () => {
  render(
    <>
      <CheckboxGroup
        name="toppings"
        aria-label="Toppings"
        value={[]}
        onChange={() => {}}
      >
        <Checkbox value="cheese">Cheese</Checkbox>
      </CheckboxGroup>
      <CheckboxGroup
        name="days"
        aria-label="Days"
        value={[]}
        onChange={() => {}}
        as={InlineCheckboxGroupLayout}
      >
        <Checkbox value="mon">Mon</Checkbox>
      </CheckboxGroup>
      <CheckboxGroup
        name="sizes"
        aria-label="Sizes"
        value={[]}
        onChange={() => {}}
        variant="chips"
      >
        <Checkbox value="s">S</Checkbox>
      </CheckboxGroup>
    </>,
  );

  for (const name of ['Toppings', 'Days', 'Sizes']) {
    expect(screen.getByRole('group', { name })).toHaveClass(
      checkboxStyles.group,
    );
  }
});
