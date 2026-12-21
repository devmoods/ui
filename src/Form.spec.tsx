import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { onTestFinished } from 'vitest';

import { FieldSet, HelperText, Label, Legend, TextErrorMessage } from './Form';
import { Survey } from './Forms.stories';
import { Input } from './Input';

test.each([
  ['FieldSet', FieldSet],
  ['HelperText', HelperText],
  ['Label', Label],
  ['Legend', Legend],
] as const)('<%s /> keeps className and marks errors', (_, Component) => {
  const { rerender } = render(
    <Component className="custom" data-testid="el">
      Text
    </Component>,
  );
  const el = screen.getByTestId('el');
  const plainClass = el.className;

  expect(el).toHaveClass('custom');
  expect(el).toHaveTextContent('Text');

  rerender(
    <Component className="custom" data-testid="el" error>
      Text
    </Component>,
  );

  expect(screen.getByTestId('el').className).not.toBe(plainClass);
});

test('<FieldSet /> renders a group', () => {
  render(<FieldSet aria-label="Address" />);

  expect(screen.getByRole('group', { name: 'Address' })).toBeInTheDocument();
});

test('<Legend /> names its <FieldSet />', () => {
  render(
    <FieldSet>
      <Legend>Shipping address</Legend>
      <Input label="Street" />
    </FieldSet>,
  );

  expect(
    screen.getByRole('group', { name: 'Shipping address' }),
  ).toBeInTheDocument();
});

test('<Legend /> renders a legend element and forwards ref', () => {
  const ref = createRef<HTMLLegendElement>();
  render(
    <FieldSet>
      <Legend ref={ref}>
        <span>Shipping</span> <span>(optional)</span>
      </Legend>
    </FieldSet>,
  );

  expect(ref.current).toBeInstanceOf(HTMLLegendElement);
  expect(
    screen.getByRole('group', { name: 'Shipping (optional)' }),
  ).toBeInTheDocument();
});

test('<Legend /> handles empty children and dangerouslySetInnerHTML', () => {
  const { rerender } = render(
    <FieldSet>
      <Legend data-testid="legend" />
    </FieldSet>,
  );

  expect(screen.getByTestId('legend')).toBeInstanceOf(HTMLLegendElement);
  expect(screen.getByTestId('legend')).toBeEmptyDOMElement();

  rerender(
    <FieldSet>
      <Legend
        data-testid="legend"
        dangerouslySetInnerHTML={{ __html: '<strong>Billing</strong>' }}
      />
    </FieldSet>,
  );

  expect(screen.getByRole('group', { name: 'Billing' })).toBeInTheDocument();
});

test('<Label /> labels a field', () => {
  render(
    <>
      <Label htmlFor="name">Name</Label>
      <input id="name" />
    </>,
  );

  expect(screen.getByLabelText('Name')).toBeInTheDocument();
});

test('<TextErrorMessage /> shows the error text', () => {
  render(
    <TextErrorMessage role="alert" className="custom">
      Required
    </TextErrorMessage>,
  );

  expect(screen.getByRole('alert')).toHaveTextContent('Required');
  expect(screen.getByRole('alert')).toHaveClass('custom');
});

test('Survey story names its FieldSets and RadioGroup', () => {
  render(<Survey />);

  expect(
    screen.getByRole('radiogroup', { name: 'What do you prefer?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'What do you prefer?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'Do you know any of these?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'Rate this experience' }),
  ).toBeInTheDocument();
});

test('Survey story sends every checked technology', async () => {
  const user = userEvent.setup();
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  // Restored also when an assertion fails.
  onTestFinished(() => log.mockRestore());
  render(<Survey />);

  await user.click(screen.getByRole('checkbox', { name: 'Python' }));
  await user.click(screen.getByRole('checkbox', { name: 'Rust' }));
  fireEvent.submit(screen.getByRole('button', { name: 'Send application' }));

  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ tech: ['python', 'rust'] }),
  );
});
