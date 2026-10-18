import { render, screen } from '@testing-library/react';

import { Loader } from './Loader';

test('<Loader /> is announced as loading', () => {
  render(<Loader />);

  const loader = screen.getByRole('alert', { name: 'Loading' });
  expect(loader).toHaveAttribute('aria-busy', 'true');
  expect(loader.style.getPropertyValue('--loader-delay')).toBe('0ms');
});

test('<Loader delay inline /> keeps style and className', () => {
  render(
    <Loader delay={200} inline className="custom" style={{ color: 'red' }} />,
  );

  const loader = screen.getByRole('alert');
  expect(loader).toHaveClass('custom');
  expect(loader.style.color).toBe('red');
  expect(loader.style.getPropertyValue('--loader-delay')).toBe('200ms');
});
