import { render, screen } from '@testing-library/react';

import { LocaleProvider } from './LocaleProvider';
import { Stat } from './Stat';
import { nbTexts } from './texts';

function getChange() {
  return screen.getByText('+2').closest('[data-intent]')!;
}

test('<Stat /> shows the label, value, change, description and chart', () => {
  const { container } = render(
    <Stat
      label="Orders"
      value="24"
      change="+2"
      trend="up"
      description="vs. yesterday"
      chart={<div data-testid="chart" />}
      className="custom"
    />,
  );

  expect(screen.getByText('Orders')).toBeInTheDocument();
  expect(screen.getByText('24')).toBeInTheDocument();
  expect(screen.getByText('vs. yesterday')).toBeInTheDocument();
  expect(screen.getByTestId('chart')).toBeInTheDocument();
  expect(getChange()).toHaveAttribute('data-intent', 'success');
  expect(getChange().querySelector('svg')).toHaveAttribute('aria-hidden');
  expect(container.firstChild).toHaveClass('custom');
  expect(container.firstChild).toHaveAttribute('data-size', 'm');
});

test('<Stat /> colors the change by whether up is good', () => {
  const { rerender } = render(
    <Stat label="Costs" value="10" change="+2" trend="up" upIsGood={false} />,
  );

  expect(getChange()).toHaveAttribute('data-intent', 'danger');

  rerender(
    <Stat label="Costs" value="10" change="+2" trend="down" upIsGood={false} />,
  );

  expect(getChange()).toHaveAttribute('data-intent', 'success');

  rerender(<Stat label="Sales" value="10" change="+2" trend="down" />);

  expect(getChange()).toHaveAttribute('data-intent', 'danger');

  rerender(<Stat label="Sales" value="10" change="+2" trend="flat" />);

  expect(getChange()).toHaveAttribute('data-intent', 'none');

  rerender(<Stat label="Sales" value="10" change="+2" />);

  expect(getChange()).toHaveAttribute('data-intent', 'none');
  expect(getChange().querySelector('svg')).toBeNull();
});

test('<Stat /> without a change shows only the label and value', () => {
  const { container } = render(
    <Stat as="section" label="Orders" value="24" size="l" />,
  );
  const stat = container.firstChild as HTMLElement;

  expect(stat.tagName).toBe('SECTION');
  expect(stat).toHaveAttribute('data-size', 'l');
  expect(stat.children).toHaveLength(2);
});

test.each([
  ['up', true, 'Up, good +2'],
  ['up', false, 'Up, bad +2'],
  ['down', true, 'Down, bad +2'],
  ['down', false, 'Down, good +2'],
  ['flat', true, 'No change +2'],
] as const)(
  '<Stat trend="%s" upIsGood={%s} /> tells the trend in words',
  (trend, upIsGood, text) => {
    render(
      <Stat
        label="Sales"
        value="10"
        change="+2"
        trend={trend}
        upIsGood={upIsGood}
      />,
    );

    // The arrow and its color are hidden from screen readers, so the trend
    // is also given as text.
    expect(getChange()).toHaveTextContent(text);
  },
);

test('<Stat trend /> tells the trend without a change too, in the language of the texts', () => {
  render(
    <LocaleProvider locale="nb-NO" texts={nbTexts}>
      <Stat label="Kostnader" value="10" trend="up" upIsGood={false} />
    </LocaleProvider>,
  );

  expect(screen.getByText('Opp, dårlig')).toBeInTheDocument();
});

test('<Stat trendLabel /> wins over the text', () => {
  render(
    <Stat
      label="Costs"
      value="10"
      change="+2"
      trend="up"
      upIsGood={false}
      trendLabel="Costs went up, which is bad:"
    />,
  );

  expect(getChange()).toHaveTextContent('Costs went up, which is bad: +2');
});

test('<Stat /> keeps a change with text and elements together', () => {
  render(
    <Stat
      label="Value"
      value="100"
      trend="up"
      change={
        <>
          +<strong>2.4</strong> %
        </>
      }
    />,
  );

  // `.change` is a flex row with the arrow. Each piece would lose the
  // spaces at its edges.
  expect(screen.getByText('2.4').parentElement).toHaveTextContent(/^\+2\.4 %$/);
});
