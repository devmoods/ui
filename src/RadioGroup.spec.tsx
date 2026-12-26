import styles from './RadioGroup.module.scss';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import {
  InlineRadioGroupLayout,
  Radio,
  RadioGroup,
  StandardRadioGroupLayout,
  useRadioGroupState,
} from './RadioGroup';

test('<RadioGroup />', () => {
  const { container } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={() => {}}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>,
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      aria-disabled="false"
      class="_vstack_8d39cb _options_2db942 _radioGroup_2db942 _stack--spacing-s_8d39cb"
      data-error="false"
      data-radio-group="best-food"
      data-variant="normal"
      role="radiogroup"
      style="justify-content: flex-start; align-items: stretch;"
    >
      <label
        class="_root_2db942"
        data-checked="true"
      >
        <input
          aria-checked="true"
          aria-invalid="false"
          checked=""
          class="dmk-visually-hidden _input_2db942"
          name="best-food"
          type="radio"
          value="PIZZA"
        />
        <span
          aria-hidden="true"
          class="_radio_2db942"
        />
        <span
          class="_content_2db942"
        >
          Pizza
        </span>
      </label>
      <label
        class="_root_2db942"
        data-checked="false"
      >
        <input
          aria-checked="false"
          aria-invalid="false"
          class="dmk-visually-hidden _input_2db942"
          name="best-food"
          type="radio"
          value="SPAGHETTI"
        />
        <span
          aria-hidden="true"
          class="_radio_2db942"
        />
        <span
          class="_content_2db942"
        >
          Spaghetti
        </span>
      </label>
    </div>
  `);
});

test('<RadioGroup /> onChange', async () => {
  const onChange = vi.fn();

  render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onChange}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>,
  );

  await userEvent.click(screen.getByText('Spaghetti'));

  expect(onChange).toHaveBeenCalledTimes(1);
});

test('<RadioGroup /> with useRadioGroupState', async () => {
  const App = () => {
    const state = useRadioGroupState('1');
    return (
      <form name="foo">
        <RadioGroup {...state} name="kv">
          <Radio value="1">1</Radio>
          <Radio value="2">2</Radio>
          <Radio value="3">{(checked) => (checked ? '3x' : '3')}</Radio>
        </RadioGroup>
      </form>
    );
  };

  render(<App />);

  await userEvent.click(screen.getByText('2'));

  expect(screen.getByRole('form')).toHaveFormValues({ kv: '2' });
});

test.each([true, false])('<Radio disabled={%s} />', (disabled) => {
  render(<Radio disabled={disabled} />);

  if (disabled) {
    expect(screen.getByRole('radio')).toHaveAttribute('disabled');
  } else {
    expect(screen.getByRole('radio')).not.toHaveAttribute('disabled');
  }
});

test.each([true, false])('<Radio error={%s} />', (error) => {
  render(<Radio error={error} />);

  expect(screen.getByRole('radio')).toHaveAttribute(
    'aria-invalid',
    error ? 'true' : 'false',
  );
});

test('<RadioGroup error /> marks its options as invalid', () => {
  render(
    <RadioGroup error as={InlineRadioGroupLayout} onChange={() => {}}>
      <Radio value="a" />
      <Radio value="b" error={false} />
    </RadioGroup>,
  );
  const [first, second] = screen.getAllByRole('radio');

  expect(screen.getByRole('radiogroup')).toHaveAttribute('data-error', 'true');
  expect(first).toHaveAttribute('aria-invalid', 'true');
  // The option's own prop wins over the group.
  expect(second).toHaveAttribute('aria-invalid', 'false');
});

test('<Radio disabled /> stays disabled inside an enabled group', () => {
  render(
    <RadioGroup name="food" value="PIZZA" onChange={() => {}}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI" disabled>
        Spaghetti
      </Radio>
    </RadioGroup>,
  );

  expect(screen.getByLabelText('Pizza')).toBeEnabled();
  expect(screen.getByLabelText('Spaghetti')).toBeDisabled();
});

function StatusFilter() {
  const state = useRadioGroupState('');
  return (
    <>
      <RadioGroup
        variant="chips"
        name="status"
        aria-label="Status"
        className="filter"
        {...state}
      >
        <Radio value="">All</Radio>
        <Radio value="sent">Sent ({12})</Radio>
        <Radio value="lost" disabled>
          Lost
        </Radio>
      </RadioGroup>
      <output>{state.value}</output>
    </>
  );
}

test('<RadioGroup variant="chips" /> picks one, and the All chip clears it', async () => {
  const user = userEvent.setup();
  render(<StatusFilter />);

  const group = screen.getByRole('radiogroup', { name: 'Status' });

  expect(group).toHaveAttribute('data-variant', 'chips');
  expect(group).toHaveClass('filter');
  expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();

  await user.click(screen.getByText('Sent (12)'));

  expect(screen.getByRole('radio', { name: 'Sent (12)' })).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('sent');

  await user.click(screen.getByText('Lost'));

  expect(screen.getByRole('status')).toHaveTextContent('sent');

  await user.click(screen.getByText('All'));

  expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('chips have no radio dot and are not in a Stack', () => {
  render(<StatusFilter />);

  const label = screen.getByText('All').closest('label')!;

  expect(label.querySelector('[aria-hidden]')).toBeNull();
  expect(screen.getByRole('radiogroup')).not.toHaveAttribute('style');
});

test('<Radio onChange /> runs, and the group still updates', async () => {
  const user = userEvent.setup();
  const onGroupChange = vi.fn();
  const onSpaghetti = vi.fn();
  render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onGroupChange}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI" onChange={onSpaghetti}>
        Spaghetti
      </Radio>
    </RadioGroup>,
  );

  await user.click(screen.getByText('Spaghetti'));

  expect(onSpaghetti).toHaveBeenCalledTimes(1);
  expect(onGroupChange).toHaveBeenCalledTimes(1);
});

test('a canceled radio click keeps the old selection until the next click', async () => {
  const user = userEvent.setup();
  let cancel = true;

  function Options() {
    const group = useRadioGroupState('tea');

    return (
      <form>
        <RadioGroup name="drink" {...group}>
          <Radio value="tea">Tea</Radio>
          <Radio
            value="coffee"
            onClick={(e) => {
              if (cancel) {
                e.preventDefault();
              }
            }}
          >
            Coffee
          </Radio>
        </RadioGroup>
      </form>
    );
  }

  render(<Options />);
  const input = screen.getByLabelText<HTMLInputElement>('Coffee');

  await user.click(screen.getByText('Coffee'));

  expect(input).toHaveAttribute('aria-checked', 'false');
  expect(new FormData(input.form!).get('drink')).toBe('tea');

  cancel = false;
  await user.click(screen.getByText('Coffee'));

  expect(input).toHaveAttribute('aria-checked', 'true');
  expect(new FormData(input.form!).get('drink')).toBe('coffee');
});

test('<Radio onChange /> can stop the group change with preventDefault', async () => {
  const user = userEvent.setup();
  const onGroupChange = vi.fn();
  render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onGroupChange}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI" onChange={(e) => e.preventDefault()}>
        Spaghetti
      </Radio>
    </RadioGroup>,
  );

  await user.click(screen.getByText('Spaghetti'));

  expect(onGroupChange).not.toHaveBeenCalled();
});

test('<RadioGroup /> without name gives its radios a shared name', () => {
  render(
    <>
      <RadioGroup aria-label="First" value="a" onChange={() => {}}>
        <Radio value="a">A</Radio>
        <Radio value="b">B</Radio>
      </RadioGroup>
      <RadioGroup aria-label="Second" value="a" onChange={() => {}}>
        <Radio value="a">A</Radio>
      </RadioGroup>
    </>,
  );

  const [a, b, other] = screen.getAllByRole('radio');

  expect(a.getAttribute('name')).toBeTruthy();
  expect(b.getAttribute('name')).toBe(a.getAttribute('name'));
  expect(other.getAttribute('name')).not.toBe(a.getAttribute('name'));
});

test('<Radio /> keeps its own aria-invalid, and error wins over it', () => {
  render(
    <>
      <Radio name="alone" value="a" error aria-invalid={false}>
        Alone, error
      </Radio>
      <RadioGroup name="food" value="" onChange={() => {}}>
        <Radio value="pizza" aria-invalid>
          In a group, aria-invalid
        </Radio>
        <Radio value="pasta">In a group</Radio>
      </RadioGroup>
    </>,
  );
  const invalid = (name: string) =>
    screen.getByRole('radio', { name }).getAttribute('aria-invalid');

  expect(invalid('Alone, error')).toBe('true');
  expect(invalid('In a group, aria-invalid')).toBe('true');
  expect(invalid('In a group')).toBe('false');
});

test('options with number values show as checked', async () => {
  const user = userEvent.setup();
  function Size() {
    const size = useRadioGroupState();
    return (
      <RadioGroup name="size" {...size}>
        <Radio value={1}>One</Radio>
        <Radio value={2}>Two</Radio>
      </RadioGroup>
    );
  }
  render(<Size />);

  await user.click(screen.getByRole('radio', { name: 'Two' }));

  expect(screen.getByRole('radio', { name: 'Two' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'One' })).not.toBeChecked();
});

test('a number value checks the option with that value as text', () => {
  render(
    <RadioGroup name="size" value={2} onChange={() => {}}>
      <Radio value="1">One</Radio>
      <Radio value="2">Two</Radio>
    </RadioGroup>,
  );

  expect(screen.getByRole('radio', { name: 'Two' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'One' })).not.toBeChecked();
});

test('an option without a value is not checked when the group has none', () => {
  render(
    <RadioGroup name="size" onChange={() => {}}>
      <Radio>Any</Radio>
    </RadioGroup>,
  );

  expect(screen.getByRole('radio', { name: 'Any' })).not.toBeChecked();
});

// On touch screens each row is 44px tall, and the `options` class drops the
// gap of the group, so the rows are not spread out more than the rest of the
// form.
test('the default layout marks its options for touch screens', () => {
  render(
    <RadioGroup
      name="delivery"
      aria-label="Delivery"
      onChange={() => {}}
      className="mine"
    >
      <Radio value="pickup">Pick up</Radio>
    </RadioGroup>,
  );

  expect(screen.getByRole('radiogroup', { name: 'Delivery' })).toHaveClass(
    styles.radioGroup,
    styles.options,
    'mine',
  );
});

test('a layout of its own, a spacing of its own and chips keep their gap', () => {
  render(
    <>
      <RadioGroup
        name="unit"
        aria-label="Unit"
        onChange={() => {}}
        as={InlineRadioGroupLayout}
      >
        <Radio value="km">km</Radio>
      </RadioGroup>
      <RadioGroup
        name="delivery"
        aria-label="Delivery"
        onChange={() => {}}
        as={StandardRadioGroupLayout}
        spacing="l"
      >
        <Radio value="pickup">Pick up</Radio>
      </RadioGroup>
      <RadioGroup
        name="size"
        aria-label="Size"
        onChange={() => {}}
        variant="chips"
      >
        <Radio value="s">S</Radio>
      </RadioGroup>
    </>,
  );

  expect(screen.getByRole('radiogroup', { name: 'Unit' })).not.toHaveClass(
    styles.options,
  );
  expect(screen.getByRole('radiogroup', { name: 'Delivery' })).not.toHaveClass(
    styles.options,
  );
  expect(screen.getByRole('radiogroup', { name: 'Size' })).not.toHaveClass(
    styles.options,
  );
});
