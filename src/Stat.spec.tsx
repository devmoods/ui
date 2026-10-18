import { render, screen } from '@testing-library/react';

import { Stat } from './Stat';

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
