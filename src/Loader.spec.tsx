import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { Loader } from './Loader';
import { AddressCheck } from './Loader.stories';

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

test('AddressCheck story keeps the loader inside its status, as valid HTML', () => {
  // A <p> can not hold the divs of Loader and CircularProgress. React warns,
  // and the browser moves them out of the status when it parses the HTML.
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  // Restored also when an assertion fails.
  onTestFinished(() => error.mockRestore());
  const html = renderToString(<AddressCheck />);
  const container = document.createElement('div');
  container.innerHTML = html;

  const status = container.querySelector('[role="status"]');
  expect(status?.querySelector('[role="progressbar"]')).not.toBeNull();
  expect(error).not.toHaveBeenCalled();
});
