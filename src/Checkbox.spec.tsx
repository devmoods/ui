import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Checkbox, useCheckboxState } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';

function StatefulCheckbox() {
  const state = useCheckboxState();
  return <Checkbox {...state}>Accept</Checkbox>;
}

test('<Checkbox /> toggles with useCheckboxState', async () => {
  const user = userEvent.setup();
  render(<StatefulCheckbox />);
  const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

  expect(checkbox).not.toBeChecked();

  await user.click(checkbox);

  expect(checkbox).toBeChecked();

  await user.click(checkbox);

  expect(checkbox).not.toBeChecked();
});

test('<Checkbox error /> is marked as invalid', () => {
  const { rerender } = render(<Checkbox error>Accept</Checkbox>);

  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');

  rerender(<Checkbox>Accept</Checkbox>);

  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
});

test('<Checkbox /> keeps className and style on the label', () => {
  render(
    <Checkbox className="custom" style={{ color: 'red' }}>
      Accept
    </Checkbox>,
  );
  const label = screen.getByText('Accept').closest('label')!;

  expect(label).toHaveClass('custom');
  expect(label.style.color).toBe('red');
});

test('<Checkbox /> inside a group gets name and checked from the group', () => {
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

test.each(['normal', 'chips'] as const)(
  '<Checkbox indeterminate /> is partly checked (%s)',
  (variant) => {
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
    const { rerender } = render(group(true));
    const citrus = screen.getByLabelText('Citrus');

    expect(citrus).toBePartiallyChecked();
    expect(citrus).toHaveProperty('indeterminate', true);
    expect(screen.getByLabelText('Apple')).not.toBePartiallyChecked();
    expect(screen.getByLabelText('Apple')).toBeChecked();

    rerender(group(false));

    expect(citrus).not.toBePartiallyChecked();
    expect(citrus).toHaveProperty('indeterminate', false);
    expect(citrus).toBeChecked();
  },
);

test('<Checkbox indeterminate /> stays partly checked after a click', async () => {
  const user = userEvent.setup();
  render(
    <Checkbox defaultChecked indeterminate>
      All
    </Checkbox>,
  );

  await user.click(screen.getByLabelText('All'));

  expect(screen.getByLabelText('All')).toHaveProperty('indeterminate', true);
});

test('<Checkbox /> without indeterminate leaves the input alone', async () => {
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

test('<Checkbox /> gives its input to the ref', () => {
  const ref = createRef<HTMLInputElement>();
  render(<Checkbox ref={ref}>Accept</Checkbox>);

  expect(ref.current).toBe(screen.getByLabelText('Accept'));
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

test('<Checkbox /> keeps its own aria-invalid, and error wins over it', () => {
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

test('a canceled uncontrolled click keeps a previous edit and the next change works', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  let cancel = false;
  render(
    <Checkbox
      onChange={onChange}
      onClick={(e) => {
        if (cancel) {
          e.preventDefault();
        }
      }}
    >
      Daily
    </Checkbox>,
  );
  const label = screen.getByText('Daily');

  await user.click(label);
  cancel = true;
  await user.click(label);

  expect(onChange).toHaveBeenCalledOnce();
  expect(screen.getByLabelText('Daily')).toBeChecked();

  cancel = false;
  await user.click(label);

  expect(onChange).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText('Daily')).not.toBeChecked();
});
