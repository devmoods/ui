import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { CircularProgress } from './CircularProgress';
import { Loader } from './Loader';
import { AddressCheck } from './Loader.stories';

test('<Loader /> is a polite status named Loading', () => {
  render(<Loader />);

  const loader = screen.getByRole('status', { name: 'Loading' });
  expect(loader).toHaveTextContent('Loading');
  expect(screen.queryByRole('alert')).toBeNull();
  // aria-busy would tell screen readers to wait with the news.
  expect(loader).not.toHaveAttribute('aria-busy');
  expect(loader.style.getPropertyValue('--loader-delay')).toBe('0ms');
});

test('<Loader /> with a spinner says Loading once', () => {
  render(
    <>
      <Loader>
        <CircularProgress />
      </Loader>
      <Loader aria-label="Loading orders">
        <CircularProgress aria-label="Orders" />
      </Loader>
    </>,
  );

  const [loader, orders] = screen.getAllByRole('status');
  expect(loader).toHaveAccessibleName('Loading');
  expect(orders).toHaveAccessibleName('Loading orders');
  // A status reads its content, not its name, so the words are in it.
  expect(loader).toHaveTextContent(/^Loading$/);
  expect(orders).toHaveTextContent(/^Loading orders$/);
  // The spinner without its own name is hidden, as the Loader names it.
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getByRole('progressbar', { name: 'Orders' })).toBeVisible();
  // Outside a Loader it still has a name.
  render(<CircularProgress />);
  expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeVisible();
});

test('<Loader delay inline /> keeps style and className', () => {
  render(
    <Loader delay={200} inline className="custom" style={{ color: 'red' }} />,
  );

  const loader = screen.getByRole('status');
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
