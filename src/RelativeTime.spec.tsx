import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { LocaleProvider } from './LocaleProvider';
import { RelativeTime } from './RelativeTime';

const NOW = new Date('2026-11-30T12:00:00Z');
const MINUTE = 60_000;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

test('shows how long ago, in a <time> element with the exact time', () => {
  const ref = createRef<HTMLTimeElement>();
  render(
    <RelativeTime
      ref={ref}
      date={new Date(NOW.getTime() - 5 * MINUTE)}
      className="custom"
      style={{ color: 'red' }}
    />,
  );

  const time = screen.getByText('5 minutes ago');
  expect(time.tagName).toBe('TIME');
  expect(time).toBe(ref.current);
  expect(time).toHaveAttribute('datetime', '2026-11-30T11:55:00.000Z');
  expect(time).toHaveClass('custom');
  expect(time).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  // The full date in the browser's time zone, so only check it is there.
  expect(time.title).toMatch(/2026/);
});

test('keeps a string date as it is in dateTime, and a title prop wins', () => {
  render(<RelativeTime date="2026-11-29T12:00:00Z" title="Sent by Kari" />);

  const time = screen.getByText('1 day ago');
  expect(time).toHaveAttribute('datetime', '2026-11-29T12:00:00Z');
  expect(time).toHaveAttribute('title', 'Sent by Kari');
});

test('follows the clock while the page is open', async () => {
  render(<RelativeTime date={NOW.getTime()} />);
  expect(screen.getByText('now')).toBeInTheDocument();

  await act(() => vi.advanceTimersByTimeAsync(MINUTE));
  expect(screen.getByText('1 minute ago')).toBeInTheDocument();

  await act(() => vi.advanceTimersByTimeAsync(59 * MINUTE));
  expect(screen.getByText('1 hour ago')).toBeInTheDocument();
});

test('updates at once when the tab is shown again', () => {
  render(<RelativeTime date={NOW} />);

  // Hidden tabs slow timers down, so the clock moves without a tick.
  vi.setSystemTime(NOW.getTime() + 3 * MINUTE);
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(screen.getByText('now')).toBeInTheDocument();

  visibility.mockReturnValue('visible');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(screen.getByText('3 minutes ago')).toBeInTheDocument();
  visibility.mockRestore();
});

test('stops the timer when the last one is gone', () => {
  const { unmount } = render(
    <>
      <RelativeTime date={NOW} />
      <RelativeTime date={NOW} />
    </>,
  );
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

test('uses the locale from LocaleProvider, and the prop wins', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <RelativeTime date={NOW.getTime() - 2 * MINUTE} />
      <RelativeTime
        date={NOW.getTime() + 3 * MINUTE}
        locale="en"
        format="narrow"
      />
    </LocaleProvider>,
  );

  expect(screen.getByText('for 2 minutter siden')).toBeInTheDocument();
  expect(screen.getByText('in 3m')).toBeInTheDocument();
});

test('shows nothing for a missing or invalid date', () => {
  const { container } = render(
    <>
      <RelativeTime date={null} />
      <RelativeTime date="not a date" />
    </>,
  );

  const times = container.querySelectorAll('time');
  expect(times).toHaveLength(2);
  for (const time of times) {
    expect(time).toHaveTextContent('');
    expect(time).not.toHaveAttribute('datetime');
    expect(time).not.toHaveAttribute('title');
  }
});

test('corrects old text from the server after hydration', async () => {
  const date = NOW.getTime() - 5 * MINUTE;
  const container = document.createElement('div');
  container.innerHTML = renderToString(<RelativeTime date={date} />);
  const time = container.querySelector('time')!;
  expect(time).toHaveTextContent('5 minutes ago');
  // The title depends on the time zone, so the server leaves it out.
  expect(time).not.toHaveAttribute('title');

  // The page reaches the browser two minutes later.
  vi.setSystemTime(NOW.getTime() + 2 * MINUTE);
  const errors: unknown[] = [];
  await act(async () => {
    hydrateRoot(container, <RelativeTime date={date} />, {
      onRecoverableError: (error) => errors.push(error),
    });
  });

  expect(errors).toEqual([]);
  expect(time).toBe(container.querySelector('time'));
  expect(time).toHaveTextContent('7 minutes ago');
  expect(time.title).toMatch(/2026/);

  // React agrees with the new text, so the next change is shown too.
  await act(() => vi.advanceTimersByTimeAsync(MINUTE));
  expect(time).toHaveTextContent('8 minutes ago');
});
