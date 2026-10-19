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
  expect(progress.style.transform).toBe('rotate(-90deg)');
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
