import { render, screen } from '@testing-library/react';

import { FieldSet, HelperText, Label, Legend, TextErrorMessage } from './Form';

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
