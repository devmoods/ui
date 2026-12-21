import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Select, useSelectState } from './Select';

function StatefulSelect() {
  const state = useSelectState('oslo');
  return (
    <Select label="City" {...state}>
      <option value="oslo">Oslo</option>
      <option value="bergen">Bergen</option>
    </Select>
  );
}

test('<Select /> changes value with useSelectState', async () => {
  const user = userEvent.setup();
  render(<StatefulSelect />);
  const select = screen.getByRole('combobox', { name: 'City' });

  expect(select).toHaveValue('oslo');

  await user.selectOptions(select, 'bergen');

  expect(select).toHaveValue('bergen');
});

test('<Select /> shows hint and error and links them to the field', () => {
  render(
    <Select
      label="City"
      hint="Where you live"
      error="Pick a city"
      aria-describedby="extra"
      value=""
      onChange={() => {}}
    >
      <option value="">None</option>
    </Select>,
  );
  const select = screen.getByRole('combobox', { name: 'City' });

  expect(select).toHaveAttribute('aria-invalid', 'true');
  expect(select).toHaveAccessibleDescription('Where you live Pick a city');
  expect(select.getAttribute('aria-describedby')).toContain('extra');
  expect(screen.getByRole('alert')).toHaveTextContent('Pick a city');
});

test('<Select /> keeps aria-invalid from an error shown outside the field', () => {
  render(
    <>
      <Select
        label="City"
        aria-invalid
        aria-describedby="city-error"
        value=""
        onChange={() => {}}
      >
        <option value="">None</option>
      </Select>
      <p id="city-error">Pick a city</p>
    </>,
  );
  const select = screen.getByRole('combobox', { name: 'City' });

  expect(select).toHaveAttribute('aria-invalid', 'true');
  expect(select).toHaveAccessibleDescription('Pick a city');
});

test('<Select /> error wins over aria-invalid={false}', () => {
  render(
    <Select
      aria-label="City"
      aria-invalid={false}
      error="Pick a city"
      value=""
      onChange={() => {}}
    >
      <option value="">None</option>
    </Select>,
  );

  expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
});

test('<Select /> shows a placeholder for a null value', () => {
  render(
    <Select
      aria-label="City"
      placeholder="Choose"
      value={null}
      onChange={() => {}}
    >
      <option value="oslo">Oslo</option>
    </Select>,
  );

  expect(screen.getByRole('combobox')).toHaveValue('');
  expect(screen.getByRole('option', { name: 'Choose' })).toBeInTheDocument();
  expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'false');
});

test('<Select /> uses the id prop and can be disabled', () => {
  render(
    <Select id="city" label="City" disabled className="custom">
      <option value="oslo">Oslo</option>
    </Select>,
  );
  const select = screen.getByLabelText('City');

  expect(select).toHaveAttribute('id', 'city');
  expect(select).toBeDisabled();
  expect(select.closest('.custom')).toHaveAttribute('data-disabled', 'true');
});

// Each write sets or removes the `selected` attribute, which observers of
// the page see as a change.
test('<Select /> only writes the default options when they change', () => {
  const setDefault = vi.spyOn(
    HTMLOptionElement.prototype,
    'defaultSelected',
    'set',
  );
  const select = (value: string, hint: string) => (
    <Select label="City" hint={hint} value={value} onChange={() => {}}>
      <option value="oslo">Oslo</option>
      <option value="bergen">Bergen</option>
      <option value="tromso">Tromsø</option>
    </Select>
  );
  const { rerender } = render(select('oslo', 'One'));

  expect(screen.getByRole('option', { name: 'Oslo' })).toHaveAttribute(
    'selected',
  );

  setDefault.mockClear();

  rerender(select('oslo', 'Two'));

  expect(setDefault).not.toHaveBeenCalled();

  rerender(select('bergen', 'Two'));

  expect(setDefault).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('option', { name: 'Bergen' })).toHaveAttribute(
    'selected',
  );
  expect(screen.getByRole('option', { name: 'Oslo' })).not.toHaveAttribute(
    'selected',
  );

  setDefault.mockRestore();
});
