import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { LocaleProvider } from './LocaleProvider';
import { RelativeTime } from './RelativeTime';
import { mockMachineZone } from './testMachineZone';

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

test('writes dateTime the way HTML allows, the same in every time zone', () => {
  const { container } = render(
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
    [...container.querySelectorAll('time')].map((time) => time.dateTime),
  ).toEqual([
    '2026-11-29T12:00:00.000Z',
    '2026-11-30T11:50:00.000Z',
    '2026-11-30T12:00:00.000Z',
    '2026-11-30T12:00:00.000',
    '2026-12-01T00:00:00.000',
    '2026-11-29',
    '2026-11-29',
  ]);
});

test('shows the full date in the time zone given', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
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

  warn.mockRestore();
});

/** The formatters made for dates, and not the lookup of the time zone. */
const dateFormatters = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([locale]) => locale !== undefined);

test('makes no date formatter for a title prop', () => {
  const DateTimeFormat = vi.spyOn(Intl, 'DateTimeFormat');
  const { rerender } = render(
    <RelativeTime date={NOW} locale="it" title="Sent by Kari" />,
  );

  expect(dateFormatters(DateTimeFormat)).toEqual([]);
  expect(screen.getByText('ora')).toHaveAttribute('title', 'Sent by Kari');

  rerender(<RelativeTime date={NOW} locale="it" />);

  expect(dateFormatters(DateTimeFormat)).toHaveLength(1);
  expect(screen.getByText('ora').title).toMatch(/novembre 2026/);

  DateTimeFormat.mockRestore();
});

test('makes one date formatter per locale', () => {
  const DateTimeFormat = vi.spyOn(Intl, 'DateTimeFormat');
  const { rerender } = render(
    <LocaleProvider locale="fr">
      <RelativeTime date={NOW} />
      <RelativeTime date={NOW.getTime() - MINUTE} />
    </LocaleProvider>,
  );
  const fullDate = { dateStyle: 'long', timeStyle: 'short' };

  expect(dateFormatters(DateTimeFormat)).toEqual([[['fr', 'en'], fullDate]]);

  rerender(
    <LocaleProvider locale="de">
      <RelativeTime date={NOW} />
      <RelativeTime date={NOW.getTime() - MINUTE} />
    </LocaleProvider>,
  );

  expect(dateFormatters(DateTimeFormat)).toEqual([
    [['fr', 'en'], fullDate],
    [['de', 'en'], fullDate],
  ]);

  DateTimeFormat.mockRestore();
});

test('the tooltip follows the machine to a new time zone', async () => {
  const machine = mockMachineZone('Europe/Oslo');
  const date = '2026-10-20T00:30:00Z';

  try {
    const { rerender } = render(
      <RelativeTime date={date} data-testid="time" />,
    );

    expect(screen.getByTestId('time').title).toContain('October 20');

    await machine.travelTo('America/Los_Angeles');
    rerender(<RelativeTime date={date} data-testid="time" />);

    expect(screen.getByTestId('time').title).toContain('October 19');
  } finally {
    machine.restore();
  }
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

test('reads en_US in the locale prop as en-US', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <RelativeTime date={NOW.getTime() - 2 * MINUTE} locale="en_US" />
    </LocaleProvider>,
  );

  expect(screen.getByText('2 minutes ago')).toBeInTheDocument();
});

test('shows nothing for a missing or invalid date', () => {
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

  // Testing Library does not know this root, so unmount it here. Then the
  // shared clock stops, and the next tests start it again.
  act(() => root.unmount());

  expect(vi.getTimerCount()).toBe(0);
});

test('the clock starts again after the last one was unmounted', async () => {
  render(<RelativeTime date={NOW} />);
  await act(() => vi.advanceTimersByTimeAsync(MINUTE));

  expect(screen.getByText('1 minute ago')).toBeInTheDocument();
});

test('the full date follows the machine when the user comes back to the tab', async () => {
  const machine = mockMachineZone('Europe/Oslo');
  onTestFinished(machine.restore);
  const date = new Date('2026-10-20T00:30:00Z');
  render(
    <>
      <RelativeTime date={date} />
      <RelativeTime date={date} timeZone="Europe/Oslo" />
    </>,
  );
  const [local, oslo] = Array.from(document.querySelectorAll('time'));
  const { textContent } = local;

  expect(local.title).toMatch(/^October 20, 2026/);

  await machine.travelTo('America/Los_Angeles');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });

  expect(local).toHaveTextContent(textContent);
  expect(local.title).toMatch(/^October 19, 2026/);
  expect(oslo.title).toMatch(/^October 20, 2026/);
});

test('shows a date without a time as a day, with no time in the tooltip', async () => {
  // Local time, so the test holds in every time zone.
  vi.setSystemTime(new Date(2026, 11, 11, 15, 0));
  render(
    <>
      <RelativeTime date="2026-12-11" />
      <RelativeTime date="2026-12-12" />
    </>,
  );
  const [today, tomorrow] = Array.from(document.querySelectorAll('time'));

  expect(today).toHaveTextContent('today');
  expect(tomorrow).toHaveTextContent('tomorrow');
  expect(today).toHaveAttribute('dateTime', '2026-12-11');
  expect(today).toHaveAttribute(
    'title',
    new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(
      new Date(2026, 11, 11),
    ),
  );
});
