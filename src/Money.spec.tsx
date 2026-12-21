import { render, screen } from '@testing-library/react';

import { formatCurrency } from './format/currency';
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

test.each([-0.001, -0, 0.1 + 0.2 - 0.3 - 2e-16])(
  '<Money value={%s} /> is zero with no minus, as it rounds to zero',
  (value) => {
    render(<Money value={value} />);

    const money = screen.getByText('NOK\u00a00.00', { normalizer: (t) => t });

    expect(money).not.toHaveAttribute('data-negative');
    expect(formatCurrency(value)).toBe('NOK\u00a00.00');
  },
);

test.each(['ar', 'ar-EG', 'he', 'fa'])(
  '<Money locale="%s" /> is zero with no minus, as it rounds to zero',
  (locale) => {
    const { container } = render(<Money value={-0.001} locale={locale} />);

    const money = container.firstElementChild!;

    expect(money.textContent).toBe(formatCurrency(0, { locale }));
    expect(money).not.toHaveAttribute('data-negative');
  },
);

test('<Money /> marks an amount that rounds to below zero as negative', () => {
  render(<Money value={-0.005} />);

  const money = screen.getByText('-NOK\u00a00.01', { normalizer: (t) => t });

  expect(money).toHaveAttribute('data-negative', 'true');
});

test('<Money /> uses its signDisplay for amounts that round to zero', () => {
  render(<Money value={-0.001} signDisplay="always" />);

  const money = screen.getByText('-NOK\u00a00.00', { normalizer: (t) => t });

  expect(money).not.toHaveAttribute('data-negative');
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

test('<Money /> with a code that is not a currency shows the plain number', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<Money value={-1234.5} currency="US Dollar" />);

  const money = screen.getByText('-1,234.50');

  expect(money).toHaveAttribute('data-negative');
  expect(warn).toHaveBeenCalledWith(
    '@devmoods/ui: "US Dollar" is not a currency code. Use one like "NOK".',
  );

  warn.mockRestore();
});
