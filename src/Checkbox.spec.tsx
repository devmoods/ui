import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Checkbox, useCheckboxState } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';

test('<Checkbox /> toggles with useCheckboxState, places className/style on the outer label, and inherits name and checked from CheckboxGroup', async () => {
  const user = userEvent.setup();
  function StatefulCheckbox() {
    const state = useCheckboxState();
    return (
      <Checkbox {...state} className="mine" style={{ marginTop: '7px' }}>
        Accept
      </Checkbox>
    );
  }

  const { container, unmount } = render(<StatefulCheckbox />);
  const label = container.querySelector('label')!;
  expect(label).toHaveClass('mine');
  expect(label.style.marginTop).toBe('7px');
  const checkbox = screen.getByRole('checkbox', { name: 'Accept' });
  expect(checkbox).not.toBeChecked();
  await user.click(checkbox);
  expect(checkbox).toBeChecked();
  await user.click(checkbox);
  expect(checkbox).not.toBeChecked();
  unmount();

  render(
    <CheckboxGroup name="fruits" value={['apple']} onChange={() => {}}>
      <Checkbox value="apple">Apple</Checkbox>
      <Checkbox value="pear">Pear</Checkbox>
    </CheckboxGroup>,
  );
  expect(screen.getByLabelText('Apple')).toBeChecked();
  expect(screen.getByLabelText('Apple')).toHaveAttribute('name', 'fruits');
  expect(screen.getByLabelText('Pear')).not.toBeChecked();
});

test('<Checkbox indeterminate /> works in normal and chips variants and stays partly checked after a click', async () => {
  const user = userEvent.setup();
  for (const variant of ['normal', 'chips'] as const) {
    const group = (indeterminate: boolean) => (
      <CheckboxGroup
        variant={variant}
        name="fruits"
        value={['citrus', 'apple']}
        onChange={() => {}}
      >
        <Checkbox value="citrus" indeterminate={indeterminate}>
          Citrus
        </Checkbox>
        <Checkbox value="apple">Apple</Checkbox>
      </CheckboxGroup>
    );
    const { rerender, unmount } = render(group(true));
    const citrus = screen.getByLabelText('Citrus');

    expect(citrus, variant).toBePartiallyChecked();
    expect(citrus, variant).toHaveProperty('indeterminate', true);
    expect(screen.getByLabelText('Apple'), variant).not.toBePartiallyChecked();
    expect(screen.getByLabelText('Apple'), variant).toBeChecked();

    rerender(group(false));
    expect(citrus, variant).not.toBePartiallyChecked();
    expect(citrus, variant).toHaveProperty('indeterminate', false);
    expect(citrus, variant).toBeChecked();
    unmount();
  }

  render(
    <Checkbox defaultChecked indeterminate>
      All
    </Checkbox>,
  );
  await user.click(screen.getByLabelText('All'));
  expect(screen.getByLabelText('All')).toHaveProperty('indeterminate', true);
});

test('<Checkbox /> without indeterminate leaves imperative indeterminate alone', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLInputElement>();
  const { rerender } = render(<Checkbox ref={ref}>All</Checkbox>);

  ref.current!.indeterminate = true;
  rerender(<Checkbox ref={ref}>All of it</Checkbox>);
  expect(ref.current).toBePartiallyChecked();

  // The browser turns it off on a click.
  await user.click(ref.current!);
  expect(ref.current).not.toBePartiallyChecked();
});

test('<Checkbox /> runs the cleanup the ref callback returns', () => {
  const stop = vi.fn();
  const ref = vi.fn<(input: HTMLInputElement | null) => () => void>(() => stop);

  const { unmount } = render(<Checkbox ref={ref}>Accept</Checkbox>);
  expect(ref).toHaveBeenCalledWith(screen.getByRole('checkbox'));

  unmount();
  expect(stop).toHaveBeenCalledTimes(1);
  expect(ref).not.toHaveBeenCalledWith(null);
});

test('<Checkbox /> manages aria-invalid across error toggling, standalone props, and group context', () => {
  const { rerender, unmount } = render(<Checkbox error>Accept</Checkbox>);
  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');

  rerender(<Checkbox>Accept</Checkbox>);
  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
  unmount();

  render(
    <>
      <Checkbox error aria-invalid={false}>
        Alone, error
      </Checkbox>
      <Checkbox aria-invalid>Alone, aria-invalid</Checkbox>
      <CheckboxGroup name="fruits" value={[]} onChange={() => {}}>
        <Checkbox value="apple" aria-invalid>
          In a group, aria-invalid
        </Checkbox>
        <Checkbox value="pear">In a group</Checkbox>
      </CheckboxGroup>
    </>,
  );
  const invalid = (name: string) =>
    screen.getByRole('checkbox', { name }).getAttribute('aria-invalid');

  expect(invalid('Alone, error')).toBe('true');
  expect(invalid('Alone, aria-invalid')).toBe('true');
  expect(invalid('In a group, aria-invalid')).toBe('true');
  expect(invalid('In a group')).toBe('false');
});
