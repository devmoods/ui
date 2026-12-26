import { format as formatDate, parseISO } from 'date-fns';
import {
  type ComponentPropsWithRef,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { cacheGetOrSet } from './format/cache';
import { type DateIsh, formatRelativeTime } from './format/datetime';
import {
  isDateOnly,
  isInstant,
  machineZoneKey,
  toTimeZone,
  zoneSuffix,
} from './format/intl';
import { intlLocales } from './languageTag';
import { useLocaleProp } from './useLocaleProp';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useForkedRef } from './utils';

// One timer for every `RelativeTime` on the page. Each one reads the clock
// when it ticks, and React only renders those whose text changed.
const TICK = 10_000;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  listeners.forEach((listener) => listener());
}

// Timers are slowed down in a tab that is hidden. Update at once when the
// user comes back.
function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    tick();
  }
}

function subscribeToClock(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    timer = setInterval(tick, TICK);
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

const noSubscribe = () => () => {};

// A number, so a new `Date` with the same time does not render again.
// `NaN` when the date is missing or not valid.
function toTime(date: DateIsh | number) {
  if (date == null) {
    return NaN;
  }
  // Through `Date`, so numbers out of its range, like `Infinity`, are `NaN`.
  const value = typeof date === 'string' ? parseISO(date) : new Date(date);
  return value.getTime();
}

// The time in a form that HTML allows in `dateTime`. An instant, like a
// `Date` or a string with a time zone, becomes UTC. A string without a time
// zone is a local time, the same clock time in every time zone, so it is
// written without one. Otherwise a server in another time zone would write
// another UTC time than the browser. A date only stays a date.
function toHtmlDateTime(date: DateIsh | number, time: number) {
  if (typeof date !== 'string') {
    return new Date(time).toISOString();
  }
  if (isDateOnly(date)) {
    return formatDate(time, 'yyyy-MM-dd');
  }
  if (zoneSuffix.test(date.trim())) {
    return new Date(time).toISOString();
  }
  // From the parsed time, so forms HTML does not allow, like `20261130T1200`
  // or `24:00`, are written the normal way.
  return formatDate(time, "yyyy-MM-dd'T'HH:mm:ss.SSS");
}

// One formatter per locale and time zone, shared by every `RelativeTime` in
// a feed.
const fullDateFormats = new Map<string, Intl.DateTimeFormat>();

function formatFullDate(
  time: number,
  locale: string,
  timeZone: string | undefined,
  dateOnly: boolean,
) {
  const key = `${locale} ${timeZone ?? machineZoneKey()} ${dateOnly}`;
  // A date without a time gets no time, not a made-up midnight.
  const formatter = cacheGetOrSet(
    fullDateFormats,
    key,
    () =>
      new Intl.DateTimeFormat(intlLocales(locale), {
        dateStyle: 'long',
        ...(!dateOnly && { timeStyle: 'short' }),
        ...(timeZone && { timeZone }),
      }),
  );
  return formatter.format(time);
}

export interface RelativeTimeProps extends Omit<
  ComponentPropsWithRef<'time'>,
  'children' | 'dateTime'
> {
  /** The time. A string is read as an ISO date, like `2026-11-30T12:00:00Z`. */
  date: DateIsh | number;
  /**
   * `long` gives `5 minutes ago`, `short` gives `5 min. ago` and `narrow`
   * gives `5m ago`.
   */
  format?: Intl.RelativeTimeFormatStyle;
  /** A language tag, like `nb-NO`. Defaults to the `LocaleProvider`, or `en`. */
  locale?: string;
  /**
   * The time zone of the date and time in the tooltip, like `Europe/Oslo`.
   * Defaults to the time zone of the browser. A string without a time zone,
   * like `2026-11-30T12:00`, is shown as written.
   */
  timeZone?: string;
}

/**
 * How long ago something happened, like `5 minutes ago`, or how long until
 * it happens, like `in 2 days`. The text follows the clock while the page is
 * open. It is a `<time>` element with the exact time in `dateTime`, and the
 * date and time as a tooltip in the browser.
 *
 * Safe with server rendering: the server writes the text, and the browser
 * corrects it right after hydration if a minute has passed.
 */
export function RelativeTime({
  date,
  format = 'long',
  locale: localeProp,
  timeZone: timeZoneProp,
  title,
  ref,
  ...props
}: RelativeTimeProps) {
  const locale = useLocaleProp(localeProp);
  const time = toTime(date);
  const valid = !Number.isNaN(time);

  const dateOnly = isDateOnly(date);
  // A date without a time counts whole days, so it is passed as it is.
  const getText = () =>
    formatRelativeTime(dateOnly ? date : time, { locale, style: format });
  const text = useSyncExternalStore(subscribeToClock, getText, getText);

  // The server and the browser have their own clocks. When the text from
  // the server is old, React keeps it after hydration, so it is fixed here.
  // React already has the new text, so the two agree again.
  const ownRef = useRef<HTMLTimeElement>(null);
  const forkedRef = useForkedRef(ownRef, ref);
  useSafeLayoutEffect(() => {
    const node = ownRef.current;
    if (node && node.textContent !== text) {
      node.textContent = text;
    }
  }, [text]);

  // The full date depends on the time zone, which can be another one on the
  // server. It is only added in the browser, after hydration.
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const timeZone =
    hydrated && valid && title === undefined && isInstant(date!)
      ? toTimeZone(timeZoneProp)
      : undefined;
  const fullDate = useMemo(
    () =>
      hydrated && valid && title === undefined
        ? formatFullDate(time, locale ?? 'en', timeZone, dateOnly)
        : undefined,
    [hydrated, valid, title, time, locale, timeZone, dateOnly],
  );

  const dateTime = valid ? toHtmlDateTime(date, time) : undefined;

  return (
    <time
      {...props}
      ref={forkedRef}
      dateTime={dateTime}
      title={title ?? fullDate}
      suppressHydrationWarning
    >
      {text}
    </time>
  );
}
