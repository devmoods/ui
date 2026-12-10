import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { Checkbox } from './Checkbox';
import {
  CheckboxGroup,
  InlineCheckboxGroupLayout,
  StandardCheckboxGroupLayout,
  useCheckboxGroupState,
} from './CheckboxGroup';
import { Switch } from './Switch';

test('propagates disabled from the group while keeping individually disabled options disabled', () => {
  const { unmount } = render(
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
  unmount();

  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}} disabled>
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );
  expect(screen.getByLabelText('Cheese')).toBeDisabled();
});

test('updates value with useCheckboxGroupState, supports InlineCheckboxGroupLayout, and keeps className', async () => {
  const user = userEvent.setup();
  function StatefulGroup({
    as = StandardCheckboxGroupLayout,
  }: {
    as?: typeof InlineCheckboxGroupLayout;
  }) {
    const state = useCheckboxGroupState(['cheese']);
    return (
      <>
        <CheckboxGroup
          name="toppings"
          aria-label="Toppings"
          className="toppings"
          as={as}
          {...state}
        >
          <Checkbox value="cheese">Cheese</Checkbox>
          <Checkbox value="ham">Ham</Checkbox>
        </CheckboxGroup>
        <output>{state.value.join(',')}</output>
      </>
    );
  }

  const { unmount } = render(<StatefulGroup />);
  const group = screen.getByRole('group', { name: 'Toppings' });
  expect(group).toBeInTheDocument();
  expect(group).toHaveClass('toppings');
  expect(screen.getByRole('status')).toHaveTextContent('cheese');

  await user.click(screen.getByLabelText('Ham'));
  expect(screen.getByLabelText('Ham')).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('cheese,ham');

  await user.click(screen.getByLabelText('Cheese'));
  expect(screen.getByLabelText('Cheese')).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent(/^ham$/);
  unmount();

  render(<StatefulGroup as={InlineCheckboxGroupLayout} />);
  expect(screen.getByRole('group', { name: 'Toppings' })).toContainElement(
    screen.getByLabelText('Ham'),
  );
});

test('chips variant picks many without checkbox indicators', async () => {
  const user = userEvent.setup();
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
  render(<TagFilter />);

  const group = screen.getByRole('group', { name: 'Tags' });
  expect(group).toHaveAttribute('data-variant', 'chips');
  expect(group).toHaveClass('filter');
  const label = screen.getByText('Cheap').closest('label')!;
  expect(label.querySelectorAll('span')).toHaveLength(1);

  await user.click(screen.getByText('Vegan (3)'));
  await user.click(screen.getByText('Cheap'));
  expect(screen.getByRole('checkbox', { name: 'Vegan (3)' })).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('vegan,cheap');

  await user.click(screen.getByText('Vegan (3)'));
  expect(screen.getByRole('checkbox', { name: 'Vegan (3)' })).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent(/^cheap$/);
});

test('marks group and options invalid on error in normal and chips variants unless overridden', () => {
  for (const variant of ['normal', 'chips'] as const) {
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
    const { rerender, unmount } = render(group(true));

    expect(screen.getByRole('group'), variant).toHaveAttribute(
      'data-error',
      'true',
    );
    expect(screen.getByLabelText('Cheese'), variant).toBeInvalid();
    expect(screen.getByLabelText('Extra'), variant).toBeInvalid();
    // The option's own prop wins over the group.
    expect(screen.getByLabelText('Ham'), variant).toBeValid();
    expect(screen.getByLabelText('Large'), variant).toBeValid();

    rerender(group(false));
    expect(screen.getByLabelText('Cheese'), variant).toBeValid();
    expect(screen.getByLabelText('Extra'), variant).toBeValid();
    unmount();
  }
});

test("runs option's own onChange before updating the group and respects preventDefault", async () => {
  const user = userEvent.setup();
  const onGroupChange = vi.fn();
  const onCheese = vi.fn();
  const onExtra = vi.fn();
  const { unmount } = render(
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
  unmount();

  const onPreventedGroupChange = vi.fn();
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={onPreventedGroupChange}>
      <Checkbox value="cheese" onChange={(e) => e.preventDefault()}>
        Cheese
      </Checkbox>
    </CheckboxGroup>,
  );

  await user.click(screen.getByLabelText('Cheese'));
  expect(onPreventedGroupChange).not.toHaveBeenCalled();
});

test('matches number and string option values', async () => {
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
  const { unmount } = render(<Sizes />);
  const one = screen.getByRole('checkbox', { name: 'One' });
  const two = screen.getByRole('checkbox', { name: 'Two' });

  await user.click(one);
  await user.click(two);
  expect(one).toBeChecked();
  expect(two).toBeChecked();

  await user.click(one);
  expect(one).not.toBeChecked();
  expect(two).toBeChecked();
  unmount();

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
