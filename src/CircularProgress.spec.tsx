import { render, screen } from '@testing-library/react';

import { CircularProgress } from './CircularProgress';

test('<CircularProgress /> without a value has no aria-valuenow', () => {
  render(<CircularProgress>Loading</CircularProgress>);

  const progress = screen.getByRole('progressbar');

  expect(progress).not.toHaveAttribute('aria-valuenow');
  expect(progress).toHaveStyle({ width: '52px', height: '52px' });
  expect(screen.getByText('Loading')).toBeInTheDocument();
});

test('<CircularProgress value /> shows how far it has come', () => {
  render(
    <CircularProgress value={42.4} size={40} color="red" className="custom" />,
  );

  const progress = screen.getByRole('progressbar');

  expect(progress).toHaveAttribute('aria-valuenow', '42');
  expect(progress).toHaveClass('custom');
  expect(progress.style.color).toBe('red');
});

test('<CircularProgress style /> keeps the size and color', () => {
  render(<CircularProgress value={10} size={40} style={{ marginTop: 4 }} />);

  const progress = screen.getByRole('progressbar');

  expect(progress.style.marginTop).toBe('4px');
  expect(progress).toHaveStyle({ width: '40px', height: '40px' });
  expect(progress.style.color).not.toBe('');
});

test('<CircularProgress /> shows its children in the text color', () => {
  render(
    <CircularProgress value={50} aria-label="Goal">
      <strong>50%</strong>
    </CircularProgress>,
  );

  expect(screen.getByText('50%').parentElement!.style.color).toBe(
    'var(--colors-primary-text)',
  );
});

test('<CircularProgress /> keeps its children upright and still', () => {
  const { rerender } = render(
    <CircularProgress aria-label="Loading">
      <strong>Wait</strong>
    </CircularProgress>,
  );

  const isTurned = (element: HTMLElement) => {
    for (
      let node: HTMLElement | null = element;
      node;
      node = node.parentElement
    ) {
      if (node.style.transform || /indeterminate|static/.test(node.className)) {
        return true;
      }
    }
    return false;
  };

  const progress = screen.getByRole('progressbar');

  expect(progress.querySelector('svg')!.getAttribute('class')).toMatch(
    /indeterminate/,
  );
  expect(isTurned(screen.getByText('Wait'))).toBe(false);

  rerender(
    <CircularProgress value={50} aria-label="Goal">
      <strong>Wait</strong>
    </CircularProgress>,
  );

  expect(progress.querySelector('svg')!.getAttribute('class')).toMatch(
    /static/,
  );
  expect(isTurned(screen.getByText('Wait'))).toBe(false);
});

test('<CircularProgress value /> is a progressbar from 0 to 100', () => {
  render(<CircularProgress value={30} aria-label="Weekly goal" />);

  const progress = screen.getByRole('progressbar', { name: 'Weekly goal' });

  expect(progress).toHaveAttribute('aria-valuenow', '30');
  expect(progress).toHaveAttribute('aria-valuemin', '0');
  expect(progress).toHaveAttribute('aria-valuemax', '100');
});

test('<CircularProgress /> spinner is named Loading by default', () => {
  const { rerender } = render(<CircularProgress />);

  const progress = screen.getByRole('progressbar', { name: 'Loading' });

  expect(progress).not.toHaveAttribute('aria-valuemin');
  expect(progress).not.toHaveAttribute('aria-valuemax');

  rerender(<CircularProgress aria-label="Loading orders" />);

  expect(
    screen.getByRole('progressbar', { name: 'Loading orders' }),
  ).toBeInTheDocument();

  rerender(
    <>
      <span id="label">Fetching</span>
      <CircularProgress aria-labelledby="label" />
    </>,
  );

  expect(
    screen.getByRole('progressbar', { name: 'Fetching' }),
  ).not.toHaveAttribute('aria-label');
});

test('<CircularProgress value /> keeps the value between 0 and 100', () => {
  const offset = () =>
    screen.getByRole('progressbar').querySelectorAll('circle')[1].style
      .strokeDashoffset;
  const { rerender } = render(<CircularProgress value={0} aria-label="Goal" />);
  const empty = offset();

  rerender(<CircularProgress value={150} aria-label="Goal" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '100',
  );
  expect(parseFloat(offset())).toBe(0);

  rerender(<CircularProgress value={-20} aria-label="Goal" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  expect(offset()).toBe(empty);

  rerender(<CircularProgress value={Infinity} aria-label="Goal" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '100',
  );
});

test('<CircularProgress value /> shows an empty ring when the value is not a number', () => {
  const { rerender } = render(<CircularProgress value={0} aria-label="Goal" />);
  const circle = screen.getByRole('progressbar').querySelectorAll('circle')[1];
  const empty = circle.style.strokeDashoffset;

  rerender(<CircularProgress value={0 / 0} aria-label="Goal" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  expect(circle.style.strokeDashoffset).toBe(empty);
});

test('<CircularProgress /> hides its drawing from screen readers', () => {
  render(<CircularProgress value={40} />);

  expect(screen.getByRole('progressbar').querySelector('svg')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});

test('<CircularProgress /> normalizes indeterminate arc length across sizes', () => {
  const { rerender } = render(<CircularProgress size={22} thickness={2} />);
  const indicator = () =>
    screen.getByRole('progressbar').querySelectorAll('circle')[1];

  expect(indicator()).toHaveAttribute('pathLength', '100');

  rerender(<CircularProgress size={64} thickness={4} />);

  expect(indicator()).toHaveAttribute('pathLength', '100');

  rerender(<CircularProgress value={40} size={40} />);

  expect(indicator()).not.toHaveAttribute('pathLength');
});
