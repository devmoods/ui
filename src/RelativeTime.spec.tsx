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

test('renders <time> with ref, HTML dateTime across input shapes, and nothing for invalid dates', () => {
  const ref = createRef<HTMLTimeElement>();
  const first = render(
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
  first.unmount();

  const shapes = render(
    <>
      {/* Instants become UTC. */}
      <RelativeTime date="2026-11-29T12:00:00Z" />
      <RelativeTime date="20261130T115000Z" />
      <RelativeTime date="2026-11-30T13:00:00+01:00" />
      {/* Local times stay local, without a time zone. */}
      <RelativeTime date="20261130T120000" />
      <RelativeTime date="2026-11-30T24:00" />
      {/* A date stays a date. */}
      <RelativeTime date="2026-11-29" />
      <RelativeTime date="20261129" />
    </>,
  );
  expect(
    [...shapes.container.querySelectorAll('time')].map((el) => el.dateTime),
  ).toEqual([
    '2026-11-29T12:00:00.000Z',
    '2026-11-30T11:50:00.000Z',
    '2026-11-30T12:00:00.000Z',
    '2026-11-30T12:00:00.000',
    '2026-12-01T00:00:00.000',
    '2026-11-29',
    '2026-11-29',
  ]);
  shapes.unmount();

  // Missing or invalid dates render empty <time></time> on server and client.
  const invalid = (
    <>
      <RelativeTime date={null} />
      <RelativeTime date="not a date" />
      <RelativeTime date={new Date(NaN)} />
      {/* Outside the range of `Date`. */}
      <RelativeTime date={Infinity} />
      <RelativeTime date={1e16} />
    </>
  );
  const server = document.createElement('div');
  server.innerHTML = renderToString(invalid);
  expect(server.innerHTML).toBe('<time></time>'.repeat(5));

  const { container } = render(invalid);
  const times = container.querySelectorAll('time');
  expect(times).toHaveLength(5);
  for (const el of times) {
    expect(el).toHaveTextContent('');
    expect(el).not.toHaveAttribute('datetime');
    expect(el).not.toHaveAttribute('title');
  }
});

test('formats title by timeZone, skips DateTimeFormat for explicit title, and caches formatter per locale', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const zones = render(
      <>
        <RelativeTime date={NOW} timeZone="Asia/Tokyo" />
        <RelativeTime date="2026-11-30T23:30" timeZone="Asia/Tokyo" />
        <RelativeTime date={NOW} timeZone="Mars/Olympus" />
      </>,
    );
    const [moment, clockTime, unknownZone] = Array.from(
      document.querySelectorAll('time'),
    );
    // 12:00 UTC is 21:00 in Tokyo.
    expect(moment.title).toMatch(/November 30, 2026.* 9:00\sPM/);
    // A time without a time zone is shown as written.
    expect(clockTime.title).toMatch(/November 30, 2026.* 11:30\sPM/);
    // A time zone that is not known is the time zone of the browser.
    expect(unknownZone.title).toBe(
      new Intl.DateTimeFormat('en', {
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(NOW),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    zones.unmount();
  } finally {
    warn.mockRestore();
  }

  const DateTimeFormat = vi.spyOn(Intl, 'DateTimeFormat');
  try {
    // Explicit title creates no formatter.
    const withTitle = render(
      <RelativeTime date={NOW} locale="it" title="Sent by Kari" />,
    );
    expect(DateTimeFormat).not.toHaveBeenCalled();
    expect(screen.getByText('ora')).toHaveAttribute('title', 'Sent by Kari');

    withTitle.rerender(<RelativeTime date={NOW} locale="it" />);
    expect(DateTimeFormat).toHaveBeenCalledTimes(1);
    expect(screen.getByText('ora').title).toMatch(/novembre 2026/);
    withTitle.unmount();

    // Shares one DateTimeFormat per locale across instances.
    DateTimeFormat.mockClear();
    const cached = render(
      <LocaleProvider locale="fr">
        <RelativeTime date={NOW} />
        <RelativeTime date={NOW.getTime() - MINUTE} />
      </LocaleProvider>,
    );
    const fullDate = { dateStyle: 'long', timeStyle: 'short' };
    expect(DateTimeFormat).toHaveBeenCalledTimes(1);
    expect(DateTimeFormat).toHaveBeenCalledWith(['fr', 'en'], fullDate);

    cached.rerender(
      <LocaleProvider locale="de">
        <RelativeTime date={NOW} />
        <RelativeTime date={NOW.getTime() - MINUTE} />
      </LocaleProvider>,
    );
    expect(DateTimeFormat).toHaveBeenCalledTimes(2);
    expect(DateTimeFormat).toHaveBeenLastCalledWith(['de', 'en'], fullDate);
  } finally {
    DateTimeFormat.mockRestore();
  }
});

test('follows the clock, refreshes on visibilitychange, and stops and restarts the shared timer', async () => {
  const first = render(
    <>
      <RelativeTime date={NOW.getTime()} />
      <RelativeTime date={NOW} />
    </>,
  );
  expect(vi.getTimerCount()).toBe(1);
  expect(screen.getAllByText('now')).toHaveLength(2);

  await act(() => vi.advanceTimersByTimeAsync(MINUTE));
  expect(screen.getAllByText('1 minute ago')).toHaveLength(2);

  await act(() => vi.advanceTimersByTimeAsync(59 * MINUTE));
  expect(screen.getAllByText('1 hour ago')).toHaveLength(2);

  first.unmount();
  expect(vi.getTimerCount()).toBe(0);

  // Clock starts again after the last instance unmounted, and updates on visibilitychange.
  vi.setSystemTime(NOW);
  render(<RelativeTime date={NOW} />);
  expect(screen.getByText('now')).toBeInTheDocument();

  // Hidden tabs slow timers down, so the clock moves without a tick.
  vi.setSystemTime(NOW.getTime() + 3 * MINUTE);
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  try {
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText('now')).toBeInTheDocument();

    visibility.mockReturnValue('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText('3 minutes ago')).toBeInTheDocument();
  } finally {
    visibility.mockRestore();
  }

  await act(() => vi.advanceTimersByTimeAsync(MINUTE));
  expect(screen.getByText('4 minutes ago')).toBeInTheDocument();
});

test('follows LocaleProvider, allows locale prop override, and normalizes en_US', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <RelativeTime date={NOW.getTime() - 2 * MINUTE} />
      <RelativeTime
        date={NOW.getTime() + 3 * MINUTE}
        locale="en"
        format="narrow"
      />
      <RelativeTime date={NOW.getTime() - 2 * MINUTE} locale="en_US" />
    </LocaleProvider>,
  );

  expect(screen.getByText('for 2 minutter siden')).toBeInTheDocument();
  expect(screen.getByText('in 3m')).toBeInTheDocument();
  expect(screen.getByText('2 minutes ago')).toBeInTheDocument();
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
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(container, <RelativeTime date={date} />, {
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

  // Testing Library does not know this root, so unmount it here.
  act(() => root.unmount());
  expect(vi.getTimerCount()).toBe(0);
});
