import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import {
  InlineRadioGroupLayout,
  Radio,
  RadioGroup,
  useRadioGroupState,
} from './RadioGroup';

test('<RadioGroup /> renders default structure', () => {
  const { container } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={() => {}}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>,
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      aria-disabled="false"
      class="_vstack_8d39cb _radioGroup_2db942 _stack--spacing-s_8d39cb"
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

test('<RadioGroup /> manages state with useRadioGroupState, render-prop children, and option onChange', async () => {
  const user = userEvent.setup();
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

  const { unmount } = render(<App />);
  await user.click(screen.getByText('2'));
  expect(screen.getByRole('form')).toHaveFormValues({ kv: '2' });
  await user.click(screen.getByText('3'));
  expect(screen.getByText('3x')).toBeInTheDocument();
  unmount();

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

test('<RadioGroup /> propagates error and aria-invalid while letting option props win, and supports InlineRadioGroupLayout', () => {
  for (const error of [true, false]) {
    const { unmount } = render(<Radio error={error} />);
    expect(screen.getByRole('radio'), `error=${error}`).toHaveAttribute(
      'aria-invalid',
      error ? 'true' : 'false',
    );
    unmount();
  }

  const { unmount } = render(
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
  unmount();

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

test('<Radio disabled /> works standalone and stays disabled inside an enabled group', () => {
  for (const disabled of [true, false]) {
    const { unmount } = render(<Radio disabled={disabled} />);
    if (disabled) {
      expect(screen.getByRole('radio'), 'disabled=true').toHaveAttribute(
        'disabled',
      );
    } else {
      expect(screen.getByRole('radio'), 'disabled=false').not.toHaveAttribute(
        'disabled',
      );
    }
    unmount();
  }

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

test('<RadioGroup variant="chips" /> picks one without radio dots or Stack styles', async () => {
  const user = userEvent.setup();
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
  render(<StatusFilter />);

  const group = screen.getByRole('radiogroup', { name: 'Status' });
  expect(group).toHaveAttribute('data-variant', 'chips');
  expect(group).toHaveClass('filter');
  expect(group).not.toHaveAttribute('style');
  const label = screen.getByText('All').closest('label')!;
  expect(label.querySelector('[aria-hidden]')).toBeNull();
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

test('<RadioGroup /> without name gives its radios a shared generated name per group', () => {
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

test('<RadioGroup /> matches number and string values and leaves valueless options unchecked', async () => {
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
  const { unmount } = render(<Size />);
  await user.click(screen.getByRole('radio', { name: 'Two' }));
  expect(screen.getByRole('radio', { name: 'Two' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'One' })).not.toBeChecked();
  unmount();

  const { unmount: unmountNumberToString } = render(
    <RadioGroup name="size" value={2} onChange={() => {}}>
      <Radio value="1">One</Radio>
      <Radio value="2">Two</Radio>
    </RadioGroup>,
  );
  expect(screen.getByRole('radio', { name: 'Two' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'One' })).not.toBeChecked();
  unmountNumberToString();

  render(
    <RadioGroup name="size" onChange={() => {}}>
      <Radio>Any</Radio>
    </RadioGroup>,
  );
  expect(screen.getByRole('radio', { name: 'Any' })).not.toBeChecked();
});
