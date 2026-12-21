import { render, screen } from '@testing-library/react';

import { ProgressBar } from './ProgressBar';

test('<ProgressBar /> fills the bar to the value', () => {
  render(<ProgressBar value={0.25} aria-label="Uploading" />);

  const bar = screen.getByRole('progressbar', { name: 'Uploading' });

  expect((bar.firstChild as HTMLElement).style.width).toBe('25%');
});

test('<ProgressBar /> tells screen readers the value in percent', () => {
  render(<ProgressBar value={0.256} aria-label="Uploading" />);

  const bar = screen.getByRole('progressbar');

  expect(bar).toHaveAttribute('aria-valuenow', '26');
  expect(bar).toHaveAttribute('aria-valuemin', '0');
  expect(bar).toHaveAttribute('aria-valuemax', '100');
});

test('<ProgressBar /> keeps the value between 0 and 100', () => {
  const { rerender } = render(<ProgressBar value={1.5} aria-label="A" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '100',
  );

  rerender(<ProgressBar value={-1} aria-label="A" />);

  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
});

test('<ProgressBar /> takes aria-labelledby, aria-valuetext, className and style', () => {
  render(
    <>
      <span id="label">Setup</span>
      <ProgressBar
        value={0.5}
        aria-labelledby="label"
        aria-valuetext="Step 2 of 4"
        className="custom"
        style={{ marginTop: 4 }}
      />
    </>,
  );

  const bar = screen.getByRole('progressbar', { name: 'Setup' });

  expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 4');
  expect(bar).toHaveClass('custom');
  expect(bar.style.marginTop).toBe('4px');
});

test('<ProgressBar /> shows an empty bar when the value is not a number', () => {
  render(<ProgressBar value={0 / 0} aria-label="Uploading" />);

  const bar = screen.getByRole('progressbar');

  expect(bar).toHaveAttribute('aria-valuenow', '0');
  expect((bar.firstChild as HTMLElement).style.width).toBe('0%');
});
