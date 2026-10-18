import { render, screen } from '@testing-library/react';

import { Money } from './Money';

test('<Money /> formats the amount in NOK by default', () => {
  render(<Money value={1234.5} className="custom" />);

  const money = screen.getByText(/1\s234,50/);
  expect(money.tagName).toBe('SPAN');
  expect(money).toHaveClass('custom');
  expect(money).not.toHaveAttribute('data-negative');
});

test('<Money minorUnits /> divides by 100, and marks negative amounts', () => {
  render(
    <Money
      as="strong"
      value={-49900}
      minorUnits
      locale="en-US"
      currency="USD"
      fractionDigits={0}
    />,
  );

  const money = screen.getByText('-$499');
  expect(money.tagName).toBe('STRONG');
  expect(money).toHaveAttribute('data-negative', 'true');
});

test('<Money signDisplay /> shows a plus on positive amounts', () => {
  render(
    <Money value={5} locale="en-US" currency="USD" signDisplay="exceptZero" />,
  );

  expect(screen.getByText('+$5.00')).toBeInTheDocument();
});
