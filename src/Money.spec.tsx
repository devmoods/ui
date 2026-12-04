import { render, screen } from '@testing-library/react';

import { LocaleProvider } from './LocaleProvider';
import { Money } from './Money';

test('<Money /> is in English and NOK without a locale', () => {
  render(<Money value={1234.5} className="custom" />);

  const money = screen.getByText('NOK\u00a01,234.50', { normalizer: (t) => t });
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

test('<Money /> follows LocaleProvider, and stays in NOK', () => {
  render(
    <LocaleProvider locale="en-US">
      <Money value={1234.5} />
      <LocaleProvider locale="nb-NO">
        <Money value={1234.5} />
      </LocaleProvider>
    </LocaleProvider>,
  );

  const normalizer = (text: string) => text;
  expect(
    screen.getByText('NOK\u00a01,234.50', { normalizer }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('1\u00a0234,50\u00a0kr', { normalizer }),
  ).toBeInTheDocument();
});
