import styles from './Calendar.module.scss';

import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useId,
  useCallback,
  useSyncExternalStore,
} from 'react';
import { IoIosArrowBack, IoIosArrowForward } from 'react-icons/io';

import { getActiveElement } from './activeElement';
import { CalendarPopupContext } from './calendarPopupContext';
import {
  type DateLocale,
  formatCalendarText,
  formatWeekdays,
  getWeekStart,
  localeCode,
  validDate,
  type WeekDay,
} from './dateLocale';
import { machineZoneKey } from './format/intl';
import { LocaleTexts } from './LocaleTexts';
import { useLocaleProp } from './useLocaleProp';
import { type MonthStep, useSwipeMonth } from './useSwipeMonth';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

/** The HTML props, `className`, `style` and `ref` go on the outer element. */
type CalendarRootProps = Omit<
  ComponentPropsWithRef<'div'>,
  'onChange' | 'defaultValue' | 'children' | 'autoFocus' | 'aria-label'
>;

export interface CalendarProps extends CalendarRootProps {
  /**
   * Currently selected date. If `null`, no date is selected.
   */
  value?: Date | null;
  /**
   * Called when the user selects a new date.
   */
  onChange?: (date: Date | null) => void;
  /**
   * Optional minimum selectable date (inclusive).
   */
  minDate?: Date;
  /**
   * Optional maximum selectable date (inclusive).
   */
  maxDate?: Date;
  /**
   * Custom predicate to disable individual days.
   */
  isDateDisabled?: (date: Date) => boolean;
  /**
   * Locale for month and weekday names and the first day of the week. A
   * language tag like `nb-NO`, or a date-fns locale. Defaults to the locale
   * from `LocaleProvider`.
   */
  locale?: DateLocale;
  /**
   * Day the week starts on. 0 = Sunday, 1 = Monday, ... Defaults to what is
   * normal in the locale, or Monday without a locale.
   */
  weekStartsOn?: WeekDay;
  /**
   * Label for assistive technologies. Defaults to `"Calendar"`.
   */
  'aria-label'?: string;
  /**
   * Optional caption element below the calendar.
   */
  caption?: ReactNode;
  /**
   * When true, the currently focused day will receive DOM focus when the
   * calendar is mounted. This is useful when opening the calendar from an
   * input using the keyboard.
   */
  autoFocus?: boolean;
}

/** The props of the calendar itself, without the HTML props. */
type CalendarOwnProps = Omit<CalendarProps, keyof CalendarRootProps>;

interface DayCell {
  date: Date;
  key: string;
  isOutsideMonth: boolean;
  label: string;
  dayOfMonth: string;
}

export interface DateRange {
  start: Date | null;
  end: Date | null;
}

export interface DateRangeCalendarProps extends Omit<
  CalendarProps,
  'value' | 'onChange'
> {
  value?: DateRange | null;
  onChange?: (value: DateRange | null) => void;
}

function normalizeDay(date: Date) {
  return startOfDay(date);
}

// The same in every time zone, unlike `getTime()` of a local midnight.
function dayKey(date: Date) {
  return format(date, 'yyyy-MM-dd');
}

// Tells React when the day changes, so a calendar that is open at midnight
// moves the today mark.
function subscribeToToday(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const waitForNextDay = () => {
    const now = new Date();
    const nextDay = normalizeDay(addDays(now, 1));
    timer = setTimeout(() => {
      onChange();
      waitForNextDay();
    }, nextDay.getTime() - now.getTime());
  };
  waitForNextDay();
  return () => clearTimeout(timer);
}

// A number, so the snapshot stays the same all day.
const getToday = () => normalizeDay(new Date()).getTime();
const getServerToday = () => null;

// Today is `null` on the server and during hydration. The server can be in
// another time zone than the browser, and a page rendered at build time is
// shown on later days.
function useToday() {
  const time = useSyncExternalStore(subscribeToToday, getToday, getServerToday);
  return useMemo(() => (time === null ? null : new Date(time)), [time]);
}

function clampToBounds(date: Date, minDate?: Date, maxDate?: Date) {
  const next = normalizeDay(date);
  const min = minDate ? normalizeDay(minDate) : undefined;
  const max = maxDate ? normalizeDay(maxDate) : undefined;

  // Keep the candidate in the month the user navigated to while no day
  // is allowed. Either limit can be in a different month.
  if (min && max && isAfter(min, max)) {
    return next;
  }
  if (min && isBefore(next, min)) {
    return min;
  }
  if (max && isAfter(next, max)) {
    return max;
  }
  return next;
}

function isDisabled(
  date: Date,
  minDate?: Date,
  maxDate?: Date,
  predicate?: (date: Date) => boolean,
) {
  const next = normalizeDay(date);
  const min = minDate ? normalizeDay(minDate) : undefined;
  const max = maxDate ? normalizeDay(maxDate) : undefined;

  if (min && isBefore(next, min)) {
    return true;
  }
  if (max && isAfter(next, max)) {
    return true;
  }
  if (predicate && predicate(next)) {
    return true;
  }
  return false;
}

// How far to look for an allowed day: up to minDate and maxDate, at most
// ten years. Without a bound, one year in that direction.
const NEAREST_ALLOWED_DAY_LIMIT = 3653;
const NEAREST_ALLOWED_DAY_OPEN_LIMIT = 366;

// The allowed day closest to `date`, so keyboard focus can start on a day
// that can take focus. On a tie, the day in the same month wins, so the
// month of `date` stays on screen, and else the day after. When no day near
// it is allowed, `date` within the bounds.
function nearestAllowedDay(
  date: Date,
  minDate?: Date,
  maxDate?: Date,
  predicate?: (date: Date) => boolean,
  // Only look this way: 1 for later days, -1 for earlier days.
  direction?: 1 | -1,
) {
  const start = clampToBounds(date, minDate, maxDate);
  if (!isDisabled(start, minDate, maxDate, predicate)) {
    return start;
  }
  const min = minDate ? normalizeDay(minDate) : undefined;
  const max = maxDate ? normalizeDay(maxDate) : undefined;

  for (let offset = 1; offset <= NEAREST_ALLOWED_DAY_LIMIT; offset++) {
    const after = addDays(start, offset);
    const before = addDays(start, -offset);
    const canAfter =
      direction !== -1 &&
      (max ? !isAfter(after, max) : offset <= NEAREST_ALLOWED_DAY_OPEN_LIMIT);
    const canBefore =
      direction !== 1 &&
      (min ? !isBefore(before, min) : offset <= NEAREST_ALLOWED_DAY_OPEN_LIMIT);
    if (!canAfter && !canBefore) {
      break;
    }
    const candidates =
      isSameMonth(before, start) && !isSameMonth(after, start)
        ? [before, after]
        : [after, before];

    for (const candidate of candidates) {
      if (candidate === after ? !canAfter : !canBefore) {
        continue;
      }
      if (!isDisabled(candidate, min, max, predicate)) {
        return candidate;
      }
    }
  }
  return start;
}

// The day `days` after `date`. Samoa had no 30 December 2011, and the browser
// gives the 31st for it. That is right for a move to later days, and a move
// to earlier days takes the 29th.
function moveDays(date: Date, days: number, direction: number) {
  const next = addDays(date, days);
  return direction < 0 && differenceInCalendarDays(next, date) !== days
    ? addDays(date, days - 1)
    : next;
}

// The day a navigation key moves keyboard focus to, or `null` for other
// keys. Disabled days are skipped in the direction of the move. When no day
// that way is allowed, focus stays where it is.
function dayForKey(
  event: KeyboardEvent<HTMLElement>,
  focusedDate: Date,
  weekStartsOn: WeekDay,
  minDate?: Date,
  maxDate?: Date,
  predicate?: (date: Date) => boolean,
) {
  let nextDate: Date;
  // Home and End look back toward the focused day. Page keys take the
  // nearest day either way.
  let direction: 1 | -1 | undefined;
  switch (event.key) {
    case 'ArrowLeft':
      nextDate = moveDays(focusedDate, -1, -1);
      direction = -1;
      break;
    case 'ArrowRight':
      nextDate = moveDays(focusedDate, 1, 1);
      direction = 1;
      break;
    case 'ArrowUp':
      nextDate = moveDays(focusedDate, -7, -1);
      direction = -1;
      break;
    case 'ArrowDown':
      nextDate = moveDays(focusedDate, 7, 1);
      direction = 1;
      break;
    case 'PageUp':
      nextDate = addMonths(focusedDate, event.shiftKey ? -12 : -1);
      break;
    case 'PageDown':
      nextDate = addMonths(focusedDate, event.shiftKey ? 12 : 1);
      break;
    case 'Home':
      nextDate = startOfWeek(focusedDate, { weekStartsOn });
      direction = 1;
      break;
    case 'End':
      nextDate = moveDays(
        focusedDate,
        (weekStartsOn + 6 - focusedDate.getDay()) % 7,
        -1,
      );
      direction = -1;
      break;
    default:
      return null;
  }
  const target = nearestAllowedDay(
    nextDate,
    minDate,
    maxDate,
    predicate,
    direction,
  );
  return isDisabled(target, minDate, maxDate, predicate) ? focusedDate : target;
}

// The name of a day button: the full date, then its states, like "today".
function dayLabel(
  label: string,
  ...states: (string | false | null | undefined)[]
) {
  return [label, ...states].filter(Boolean).join(', ');
}

// Where keyboard focus goes when the focused day is disabled. The nearest
// allowed day in the month on screen wins, so the month does not change
// under the user. Without one, focus goes to the nearest allowed day in
// another month, unless the user picked this month with the month buttons
// or a swipe: then they see the month they asked for, with no day to focus.
function allowedFocusDay(
  focusedDate: Date,
  visibleMonth: Date,
  monthChosen: boolean,
  minDate?: Date,
  maxDate?: Date,
  predicate?: (date: Date) => boolean,
) {
  const monthStart = startOfMonth(visibleMonth);
  const monthEnd = normalizeDay(endOfMonth(visibleMonth));
  const minDay = minDate && normalizeDay(minDate);
  const maxDay = maxDate && normalizeDay(maxDate);
  // With no allowed day, skip the search until the limits allow a choice.
  if (minDay && maxDay && isAfter(minDay, maxDay)) {
    return focusedDate;
  }
  const min = minDay && isAfter(minDay, monthStart) ? minDay : monthStart;
  const max = maxDay && isBefore(maxDay, monthEnd) ? maxDay : monthEnd;
  const inMonth = nearestAllowedDay(focusedDate, min, max, predicate);
  if (!isDisabled(inMonth, min, max, predicate)) {
    return inMonth;
  }
  const monthOutOfBounds = isAfter(min, max);
  if (monthChosen && !monthOutOfBounds) {
    return focusedDate;
  }
  return nearestAllowedDay(focusedDate, minDate, maxDate, predicate);
}

// Keyboard focus must be on a day that can take focus. A disabled day has
// no tabIndex, so keyboard users could not get into the days. Returns an
// allowed day when the focused day is disabled: on mount, and after the
// value, the month, minDate, maxDate or isDateDisabled change. The search
// is kept until one of them changes.
function useAllowedFocus(
  focusedDate: Date,
  visibleMonth: Date,
  monthChosen: boolean,
  minDate?: Date,
  maxDate?: Date,
  predicate?: (date: Date) => boolean,
) {
  const disabled = isDisabled(focusedDate, minDate, maxDate, predicate);
  const minTime = minDate?.getTime();
  const maxTime = maxDate?.getTime();
  return useMemo(
    () =>
      disabled
        ? allowedFocusDay(
            focusedDate,
            visibleMonth,
            monthChosen,
            minTime === undefined ? undefined : new Date(minTime),
            maxTime === undefined ? undefined : new Date(maxTime),
            predicate,
          )
        : focusedDate,
    [
      disabled,
      focusedDate,
      visibleMonth,
      monthChosen,
      minTime,
      maxTime,
      predicate,
    ],
  );
}

// The place of a day that is not in this time zone. Keeps the days after it
// under the right weekday.
const MissingDay = () => (
  <div role="gridcell" className={styles.placeholderDay} />
);

// Always six weeks, the most a month can need, from the first day of the
// week. So the calendar keeps its height when the month changes.
function getWeeks(
  month: Date,
  weekStartsOn: WeekDay,
  locale: DateLocale | undefined,
) {
  // Counted in UTC, which has every day at midnight. In a time zone, a day
  // can be missing, or start at 01:00 when summer time starts, like in Cairo.
  const first = new Date(0);
  first.setUTCFullYear(month.getFullYear(), month.getMonth(), 1);
  const daysBefore = (first.getUTCDay() - weekStartsOn + 7) % 7;

  const days = Array.from({ length: 6 * 7 }, (_, index): DayCell | null => {
    const day = new Date(first);
    day.setUTCDate(1 + index - daysBefore);
    const date = new Date(0, 0);
    date.setFullYear(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
    // Samoa had no 30 December 2011. The browser gives the 31st for it.
    if (date.getDate() !== day.getUTCDate()) {
      return null;
    }
    return {
      date,
      key: dayKey(date),
      isOutsideMonth: !isSameMonth(date, month),
      label: formatCalendarText(date, 'day', locale),
      dayOfMonth: String(date.getDate()),
    };
  });

  const weeks: (DayCell | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}

// While a swipe runs, the months before and after are shown next to the
// current one. They can not be used, and are hidden from screen readers.
function MonthDays({
  month,
  step,
  renderWeeks,
}: {
  month: Date;
  step: MonthStep;
  renderWeeks: (month: Date, current: boolean) => ReactNode;
}) {
  return (
    <div
      className={step < 0 ? styles.previousMonth : styles.nextMonth}
      aria-hidden="true"
      inert
    >
      {renderWeeks(startOfMonth(addMonths(month, step)), false)}
    </div>
  );
}

// The longest month name sets the width, so the calendar, and the date
// picker around it, keep their width when the month changes. The names use
// a fixed year, so the server and the browser render the same. Digits have
// the same width (`tabular-nums`), so the year does not matter.
function MonthLabel({
  id,
  locale,
  children,
}: {
  id?: string;
  locale: DateLocale | undefined;
  children?: ReactNode;
}) {
  const names = useMemo(
    () =>
      Array.from({ length: 12 }, (_, month) =>
        formatCalendarText(new Date(2000, month, 1), 'month', locale),
      ),
    [locale],
  );
  return (
    <div className={styles.monthLabel}>
      {/* Tells screen readers about a new month, also when focus stays on
          the month buttons. */}
      <span id={id} aria-live="polite">
        {children}
      </span>
      {names.map((name) => (
        <span key={name} className={styles.monthSizer} aria-hidden="true">
          {name}
        </span>
      ))}
    </div>
  );
}

// Moves focus along with the focused day only while focus is in the
// calendar, or nowhere. It must not take focus from the date picker's input,
// for example when a typed date or a new minDate moves the focused day.
function focusDayInCalendar(calendar: HTMLElement, date: Date) {
  const active = getActiveElement(calendar);
  const body = calendar.ownerDocument.body;
  if (calendar.contains(active) || !active || active === body) {
    focusDay(calendar, date);
  }
}

// Day buttons are found when needed, instead of keeping a ref to each one.
function focusDay(grid: HTMLElement, date: Date, options?: FocusOptions) {
  const node = grid.querySelector<HTMLButtonElement>(
    `[data-date="${dayKey(date)}"]`,
  );
  if (node && node !== getActiveElement(node)) {
    node.focus(options);
  }
}

// Enter or Space on a button makes a click with `detail` 0. Then focus stays
// on the month button, as in the WAI-ARIA date picker pattern, so the user can
// press it again. A click with the mouse or a tap moves focus to the same day
// in the new month, if that day can be picked.
function isKeyboardClick(event: MouseEvent<HTMLButtonElement>) {
  return event.detail === 0;
}

// Without a value, the month to show depends on today. Until today is known,
// only the frame of the calendar is shown, so the server and the first render
// in the browser are the same.
function CalendarPlaceholder({
  'aria-label': ariaLabel,
  caption,
  locale: localeProp,
  weekStartsOn: weekStartsOnProp,
  rootProps,
}: Pick<CalendarProps, 'aria-label' | 'caption' | 'locale' | 'weekStartsOn'> & {
  rootProps: CalendarRootProps;
}) {
  const locale = useLocaleProp(localeProp);
  const weekStartsOn = weekStartsOnProp ?? getWeekStart(localeCode(locale));
  const weekdayLabels = useMemo(
    () => formatWeekdays(startOfWeek(new Date(), { weekStartsOn }), locale),
    [weekStartsOn, locale],
  );

  return (
    <div
      {...rootProps}
      className={cx(styles.calendar, rootProps.className)}
      aria-label={ariaLabel}
      aria-busy="true"
      role="group"
    >
      <div className={styles.header}>
        <MonthLabel locale={locale} />
        <div className={styles.navButtons} aria-hidden="true">
          <button type="button" className={styles.navButton} disabled>
            <IoIosArrowBack aria-hidden />
          </button>
          <button type="button" className={styles.navButton} disabled>
            <IoIosArrowForward aria-hidden />
          </button>
        </div>
      </div>

      <div aria-hidden="true">
        <div className={styles.weekdayRow}>
          {weekdayLabels.map((label, index) => (
            // Narrow names can repeat, like S for Saturday and Sunday.
            // oxlint-disable-next-line react/no-array-index-key
            <div key={index} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>
        {/* As many weeks as the calendar always shows. */}
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className={styles.gridRow}>
            <div className={styles.placeholderDay} />
          </div>
        ))}
      </div>

      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}

function CalendarContent({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartsOn,
  'aria-label': ariaLabelProp,
  caption,
  autoFocus,
  ...rootProps
}: CalendarProps) {
  const t = useText();
  const ariaLabel = ariaLabelProp ?? t('calendar.label');
  const today = useToday();
  const initialDate = validDate(value) ?? today;
  if (!initialDate) {
    return (
      <CalendarPlaceholder
        aria-label={ariaLabel}
        caption={caption}
        locale={locale}
        weekStartsOn={weekStartsOn}
        rootProps={rootProps}
      />
    );
  }
  return (
    <SingleCalendar
      // The days are local, so they start again in a new time zone.
      key={machineZoneKey()}
      value={value}
      onChange={onChange}
      minDate={minDate}
      maxDate={maxDate}
      isDateDisabled={isDateDisabled}
      locale={locale}
      weekStartsOn={weekStartsOn}
      caption={caption}
      autoFocus={autoFocus}
      aria-label={ariaLabel}
      today={today}
      initialDate={initialDate}
      rootProps={rootProps}
    />
  );
}

// The words in it follow its own `locale` too, like the dates.
export function Calendar(props: CalendarProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <CalendarContent {...props} />
    </LocaleTexts>
  );
}

function SingleCalendar({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn: weekStartsOnProp,
  'aria-label': ariaLabel,
  caption,
  autoFocus = false,
  today,
  initialDate,
  rootProps,
}: CalendarOwnProps & {
  today: Date | null;
  initialDate: Date;
  rootProps: CalendarRootProps;
}) {
  const t = useText();
  const locale = useLocaleProp(localeProp);
  const weekStartsOn = weekStartsOnProp ?? getWeekStart(localeCode(locale));
  // An Invalid Date, like `new Date(badApiText)`, counts as no date.
  const selectedDate = validDate(value);
  // Compared by time, so a new Date object for the same moment, for example
  // from a parent re-render, does not count as a change.
  const selectedTime = selectedDate?.getTime() ?? null;
  const [prevSelectedTime, setPrevSelectedTime] = useState<number | null>(
    selectedTime,
  );

  const [visibleMonth, setVisibleMonth] = useState<Date>(() =>
    startOfMonth(initialDate),
  );

  // True when the user picked the month with the month buttons or a swipe.
  const [monthChosen, setMonthChosen] = useState(false);

  const [focusedDate, setFocusedDate] = useState<Date>(() =>
    normalizeDay(initialDate),
  );
  const allowedFocus = useAllowedFocus(
    focusedDate,
    visibleMonth,
    monthChosen,
    minDate,
    maxDate,
    isDateDisabled,
  );

  // A cleared value is a change too, so the same date given again later
  // shows its month again.
  if (selectedTime !== prevSelectedTime) {
    setPrevSelectedTime(selectedTime);
    if (selectedDate) {
      setVisibleMonth(startOfMonth(selectedDate));
      setMonthChosen(false);
      // Arrow keys continue from the new date, not from where focus was.
      setFocusedDate(normalizeDay(selectedDate));
    }
  } else if (allowedFocus.getTime() !== focusedDate.getTime()) {
    setFocusedDate(allowedFocus);
    if (!isSameMonth(allowedFocus, visibleMonth)) {
      setVisibleMonth(startOfMonth(allowedFocus));
      setMonthChosen(false);
    }
  }

  const weeks = useMemo(
    () => getWeeks(visibleMonth, weekStartsOn, locale),
    [visibleMonth, weekStartsOn, locale],
  );

  const weekdayLabels = useMemo(
    () => formatWeekdays(startOfWeek(new Date(), { weekStartsOn }), locale),
    [weekStartsOn, locale],
  );

  const labelId = useId();

  const calendarRef = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(calendarRef, rootProps.ref);
  const gridRef = useRef<HTMLDivElement>(null);

  // Move DOM focus when the logical focused date changes, but only after the
  // user has used the calendar. Otherwise it would take focus on mount.
  const hasInteractedRef = useRef(false);
  const markInteracted = () => {
    hasInteractedRef.current = true;
  };
  useEffect(() => {
    if (!focusedDate || !hasInteractedRef.current) {
      return;
    }
    focusDayInCalendar(calendarRef.current!, focusedDate);
  }, [focusedDate]);

  useAutoFocusDay(autoFocus, gridRef, focusedDate);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const committed = normalizeDay(focusedDate);
      if (!isDisabled(committed, minDate, maxDate, isDateDisabled)) {
        onChange?.(committed);
      }
      return;
    }
    const nextDate = dayForKey(
      event,
      focusedDate,
      weekStartsOn,
      minDate,
      maxDate,
      isDateDisabled,
    );
    if (!nextDate) {
      return;
    }
    event.preventDefault();
    setFocusedDate(nextDate);
    setVisibleMonth(startOfMonth(nextDate));
    setMonthChosen(false);
  };

  const minMonth = useMemo(
    () => (minDate ? startOfMonth(normalizeDay(minDate)) : null),
    [minDate],
  );
  const maxMonth = useMemo(
    () => (maxDate ? startOfMonth(normalizeDay(maxDate)) : null),
    [maxDate],
  );

  const moveFocusToMonth = useCallback(
    (month: Date) => {
      setFocusedDate((prev) => {
        const end = endOfMonth(month);
        const dayInMonth = Math.min(prev.getDate(), end.getDate());
        const candidate = normalizeDay(
          new Date(month.getFullYear(), month.getMonth(), dayInMonth),
        );
        const clamped = clampToBounds(candidate, minDate, maxDate);
        return prev.getTime() === clamped.getTime() ? prev : clamped;
      });
    },
    [maxDate, minDate],
  );

  const goToPreviousMonth = () => {
    const next = startOfMonth(addMonths(visibleMonth, -1));
    if (minMonth && isBefore(next, minMonth)) {
      return;
    }
    setMonthChosen(true);
    setVisibleMonth(next);
    moveFocusToMonth(next);
  };

  const goToNextMonth = () => {
    const next = startOfMonth(addMonths(visibleMonth, 1));
    if (maxMonth && isAfter(next, maxMonth)) {
      return;
    }
    setMonthChosen(true);
    setVisibleMonth(next);
    moveFocusToMonth(next);
  };

  const canGo = (step: MonthStep) => {
    const next = startOfMonth(addMonths(visibleMonth, step));
    return step < 0
      ? !(minMonth && isBefore(next, minMonth))
      : !(maxMonth && isAfter(next, maxMonth));
  };
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { swiping, swipeHandlers } = useSwipeMonth({
    viewportRef,
    trackRef,
    month: visibleMonth,
    canGo,
    onSwipe: (step) => {
      // A swipe moves focus along only when it is in the days already. It
      // must not take focus from the date picker's input.
      if (!gridRef.current!.contains(getActiveElement(gridRef.current))) {
        hasInteractedRef.current = false;
      }
      if (step < 0) {
        goToPreviousMonth();
      } else {
        goToNextMonth();
      }
    },
  });

  // `current` is false for the neighbor months shown during a swipe.
  const renderWeeks = (month: Date, current: boolean) =>
    (current ? weeks : getWeeks(month, weekStartsOn, locale)).map(
      (week, weekIndex) => (
        // A row is its place in the month grid.
        // oxlint-disable-next-line react/no-array-index-key
        <div key={weekIndex} className={styles.gridRow} role="row">
          {week.map((day) => {
            if (!day) {
              return <MissingDay key="missing" />;
            }
            const { date, key, isOutsideMonth, label, dayOfMonth } = day;
            const isToday = today !== null && isSameDay(date, today);
            const selected = selectedDate && isSameDay(date, selectedDate);
            const disabled = isDisabled(date, minDate, maxDate, isDateDisabled);
            const isFocused =
              focusedDate && isSameDay(date, focusedDate) && !disabled;

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                className={styles.dayCellButton}
                data-date={current ? key : undefined}
                // The browser can focus a day before a click is canceled.
                onFocus={() => {
                  if (current && !isFocused) {
                    setFocusedDate(date);
                  }
                }}
                onClick={(event) => {
                  if (!event.defaultPrevented) {
                    onChange?.(date);
                    setFocusedDate(date);
                  }
                }}
                disabled={disabled}
                aria-selected={selected || undefined}
                // An aria-label hides the text inside, so it says it all.
                aria-label={dayLabel(
                  label,
                  selected && t('calendar.selected'),
                  isToday && t('calendar.today'),
                  isOutsideMonth && t('calendar.outsideMonth'),
                )}
                tabIndex={current && isFocused ? 0 : -1}
                data-selected={selected ? 'true' : undefined}
                data-outside={isOutsideMonth ? 'true' : undefined}
                data-today={isToday ? 'true' : undefined}
                data-disabled={disabled ? 'true' : undefined}
              >
                {dayOfMonth}
              </button>
            );
          })}
        </div>
      ),
    );

  const monthLabel = formatCalendarText(visibleMonth, 'month', locale);

  return (
    <div
      {...rootProps}
      className={cx(styles.calendar, rootProps.className)}
      aria-label={ariaLabel}
      role="group"
      ref={forkedRef}
      onKeyDownCapture={(event) => {
        rootProps.onKeyDownCapture?.(event);
        markInteracted();
      }}
      onPointerDownCapture={(event) => {
        rootProps.onPointerDownCapture?.(event);
        markInteracted();
      }}
    >
      <div className={styles.header}>
        <MonthLabel id={labelId} locale={locale}>
          {monthLabel}
        </MonthLabel>
        <div className={styles.navButtons}>
          <button
            type="button"
            className={styles.navButton}
            aria-label={t('calendar.previousMonth')}
            // aria-disabled, not disabled: focus stays on the button when
            // the last month is reached with the keyboard. The click does
            // nothing there.
            aria-disabled={!canGo(-1) || undefined}
            onClick={(event) => {
              if (event.defaultPrevented) {
                return;
              }
              if (isKeyboardClick(event)) {
                hasInteractedRef.current = false;
              }
              goToPreviousMonth();
            }}
          >
            <IoIosArrowBack aria-hidden />
          </button>
          <button
            type="button"
            className={styles.navButton}
            aria-label={t('calendar.nextMonth')}
            aria-disabled={!canGo(1) || undefined}
            onClick={(event) => {
              if (event.defaultPrevented) {
                return;
              }
              if (isKeyboardClick(event)) {
                hasInteractedRef.current = false;
              }
              goToNextMonth();
            }}
          >
            <IoIosArrowForward aria-hidden />
          </button>
        </div>
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-labelledby={labelId}
        aria-readonly="true"
        onKeyDown={handleKeyDown}
        className={styles.grid}
        {...swipeHandlers}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label, index) => (
            // Narrow names can repeat, like S for Saturday and Sunday.
            // oxlint-disable-next-line react/no-array-index-key
            <div key={index} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        <div
          ref={viewportRef}
          className={styles.days}
          data-swiping={swiping || undefined}
        >
          <div ref={trackRef}>
            {swiping && canGo(-1) && (
              <MonthDays
                month={visibleMonth}
                step={-1}
                renderWeeks={renderWeeks}
              />
            )}
            {renderWeeks(visibleMonth, true)}
            {swiping && canGo(1) && (
              <MonthDays
                month={visibleMonth}
                step={1}
                renderWeeks={renderWeeks}
              />
            )}
          </div>
        </div>
      </div>

      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}

function DateRangeCalendarContent({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartsOn,
  'aria-label': ariaLabelProp,
  caption,
  autoFocus,
  ...rootProps
}: DateRangeCalendarProps) {
  const t = useText();
  const ariaLabel = ariaLabelProp ?? t('calendar.rangeLabel');
  const today = useToday();
  const fallbackDate =
    today ?? validDate(value?.start) ?? validDate(value?.end);
  if (!fallbackDate) {
    return (
      <CalendarPlaceholder
        aria-label={ariaLabel}
        caption={caption}
        locale={locale}
        weekStartsOn={weekStartsOn}
        rootProps={rootProps}
      />
    );
  }
  return (
    <RangeCalendar
      // The days are local, so they start again in a new time zone.
      key={machineZoneKey()}
      value={value}
      onChange={onChange}
      minDate={minDate}
      maxDate={maxDate}
      isDateDisabled={isDateDisabled}
      locale={locale}
      weekStartsOn={weekStartsOn}
      caption={caption}
      autoFocus={autoFocus}
      aria-label={ariaLabel}
      today={today}
      fallbackDate={fallbackDate}
      rootProps={rootProps}
    />
  );
}

// The words in it follow its own `locale` too, like the dates.
export function DateRangeCalendar(props: DateRangeCalendarProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <DateRangeCalendarContent {...props} />
    </LocaleTexts>
  );
}

/**
 * Focuses the day when the calendar is first mounted with `autoFocus`, or
 * when `autoFocus` turns on. Only once, so arrow keys can move focus away
 * from the selected day afterwards.
 */
function useAutoFocusDay(
  autoFocus: boolean,
  gridRef: RefObject<HTMLDivElement | null>,
  focusedDate: Date,
) {
  const hasAutoFocusedRef = useRef(false);
  const inPopup = use(CalendarPopupContext);
  useEffect(() => {
    if (!autoFocus) {
      hasAutoFocusedRef.current = false;
      return;
    }
    if (hasAutoFocusedRef.current) {
      return;
    }
    hasAutoFocusedRef.current = true;
    // The selected day, or the nearest allowed day when it is disabled.
    // In the date picker's popup without scrolling: the popup is not placed
    // yet, and scrolling to it would jump the page to the top. A calendar
    // on the page scrolls into view.
    focusDay(
      gridRef.current!,
      focusedDate,
      inPopup ? { preventScroll: true } : undefined,
    );
  }, [autoFocus, gridRef, focusedDate, inPopup]);
}

function RangeCalendar({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn: weekStartsOnProp,
  'aria-label': ariaLabel,
  caption,
  autoFocus = false,
  today,
  fallbackDate,
  rootProps,
}: Omit<DateRangeCalendarProps, keyof CalendarRootProps> & {
  today: Date | null;
  fallbackDate: Date;
  rootProps: CalendarRootProps;
}) {
  const t = useText();
  const locale = useLocaleProp(localeProp);
  const weekStartsOn = weekStartsOnProp ?? getWeekStart(localeCode(locale));
  // An Invalid Date, like `new Date(badApiText)`, counts as no date.
  const start = validDate(value?.start);
  const end = validDate(value?.end);

  const selectionBase = useMemo(
    () => normalizeDay(start ?? end ?? fallbackDate),
    [start, end, fallbackDate],
  );
  const derivedVisibleMonth = useMemo(
    () => startOfMonth(selectionBase),
    [selectionBase],
  );
  const propRangeKey = useMemo(
    () => `${start?.getTime() ?? 'null'}-${end?.getTime() ?? 'null'}`,
    [start, end],
  );
  const [pendingRangeKeyState, setPendingRangeKeyState] = useState<{
    key: string;
    fromPropKey: string;
  } | null>(null);
  const pendingRangeKey =
    pendingRangeKeyState && pendingRangeKeyState.fromPropKey === propRangeKey
      ? pendingRangeKeyState.key
      : null;
  const currentRangeKey = pendingRangeKey ?? propRangeKey;

  // `chosen` is true when the user picked the month with the month buttons
  // or a swipe.
  const [visibleMonthState, setVisibleMonthState] = useState<{
    month: Date;
    ownerKey: string;
    chosen?: boolean;
  }>(() => ({
    month: derivedVisibleMonth,
    ownerKey: propRangeKey,
  }));

  const [focusedDateState, setFocusedDateState] = useState<{
    date: Date;
    ownerKey: string;
  }>(() => ({
    date: selectionBase,
    ownerKey: propRangeKey,
  }));

  const ownsVisibleMonth = visibleMonthState.ownerKey === currentRangeKey;
  const visibleMonth = ownsVisibleMonth
    ? visibleMonthState.month
    : derivedVisibleMonth;
  const monthChosen = ownsVisibleMonth && !!visibleMonthState.chosen;

  const focusedDate =
    focusedDateState.ownerKey === currentRangeKey
      ? focusedDateState.date
      : selectionBase;
  const allowedFocus = useAllowedFocus(
    focusedDate,
    visibleMonth,
    monthChosen,
    minDate,
    maxDate,
    isDateDisabled,
  );
  if (allowedFocus.getTime() !== focusedDate.getTime()) {
    setFocusedDateState({ date: allowedFocus, ownerKey: currentRangeKey });
    if (!isSameMonth(allowedFocus, visibleMonth)) {
      setVisibleMonthState({
        month: startOfMonth(allowedFocus),
        ownerKey: currentRangeKey,
      });
    }
  }

  const weeks = useMemo(
    () => getWeeks(visibleMonth, weekStartsOn, locale),
    [visibleMonth, weekStartsOn, locale],
  );

  const weekdayLabels = useMemo(
    () => formatWeekdays(startOfWeek(new Date(), { weekStartsOn }), locale),
    [weekStartsOn, locale],
  );

  const labelId = useId();
  const calendarRef = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(calendarRef, rootProps.ref);
  const gridRef = useRef<HTMLDivElement>(null);

  // Move DOM focus when the logical focused date changes, but only after the
  // user has used the calendar. Otherwise it would take focus on mount.
  const hasInteractedRef = useRef(false);
  const markInteracted = () => {
    hasInteractedRef.current = true;
  };
  useEffect(() => {
    if (!focusedDate || !hasInteractedRef.current) {
      return;
    }

    focusDayInCalendar(calendarRef.current!, focusedDate);
  }, [focusedDate]);

  useAutoFocusDay(autoFocus, gridRef, focusedDate);

  const commitRangeChange = (nextDate: Date) => {
    const committed = normalizeDay(nextDate);
    if (isDisabled(committed, minDate, maxDate, isDateDisabled)) {
      return;
    }

    let nextRange: { start: Date; end: Date | null };

    if (!start || (start && end)) {
      // Start a new range.
      nextRange = { start: committed, end: null };
    } else {
      // We have a start but no end.
      if (isBefore(committed, normalizeDay(start))) {
        // If user chooses a date before start, treat it as new start.
        nextRange = { start: committed, end: null };
      } else {
        nextRange = { start: normalizeDay(start), end: committed };
      }
    }

    const nextRangeKey = `${nextRange.start.getTime()}-${
      nextRange.end?.getTime() ?? 'null'
    }`;
    setPendingRangeKeyState({ key: nextRangeKey, fromPropKey: propRangeKey });
    onChange?.(nextRange);
    setFocusedDateState({ date: committed, ownerKey: nextRangeKey });
    setVisibleMonthState({
      month: startOfMonth(committed),
      ownerKey: nextRangeKey,
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      commitRangeChange(focusedDate);
      return;
    }
    const nextDate = dayForKey(
      event,
      focusedDate,
      weekStartsOn,
      minDate,
      maxDate,
      isDateDisabled,
    );
    if (!nextDate) {
      return;
    }
    event.preventDefault();
    setFocusedDateState({ date: nextDate, ownerKey: currentRangeKey });
    setVisibleMonthState({
      month: startOfMonth(nextDate),
      ownerKey: currentRangeKey,
    });
  };

  const goToPreviousMonth = () => {
    const minMonth = minDate ? startOfMonth(normalizeDay(minDate)) : null;
    const next = startOfMonth(addMonths(visibleMonth, -1));
    if (minMonth && isBefore(next, minMonth)) {
      return;
    }

    setVisibleMonthState({
      month: next,
      ownerKey: currentRangeKey,
      chosen: true,
    });
    setFocusedDateState((prev) => {
      const endOfNextMonth = endOfMonth(next);
      // The day of the month focus is on now. After a new value from
      // outside, that is the day of the value, not the old focus.
      const from =
        prev.ownerKey === currentRangeKey ? prev.date : selectionBase;
      const dayInMonth = Math.min(from.getDate(), endOfNextMonth.getDate());
      const candidate = normalizeDay(
        new Date(next.getFullYear(), next.getMonth(), dayInMonth),
      );
      const clamped = clampToBounds(candidate, minDate, maxDate);
      const prevDate = prev.ownerKey === currentRangeKey ? prev.date : null;
      return prevDate && prevDate.getTime() === clamped.getTime()
        ? prev
        : { date: clamped, ownerKey: currentRangeKey };
    });
  };

  const goToNextMonth = () => {
    const maxMonth = maxDate ? startOfMonth(normalizeDay(maxDate)) : null;
    const next = startOfMonth(addMonths(visibleMonth, 1));
    if (maxMonth && isAfter(next, maxMonth)) {
      return;
    }

    setVisibleMonthState({
      month: next,
      ownerKey: currentRangeKey,
      chosen: true,
    });
    setFocusedDateState((prev) => {
      const endOfNextMonth = endOfMonth(next);
      // The day of the month focus is on now. After a new value from
      // outside, that is the day of the value, not the old focus.
      const from =
        prev.ownerKey === currentRangeKey ? prev.date : selectionBase;
      const dayInMonth = Math.min(from.getDate(), endOfNextMonth.getDate());
      const candidate = normalizeDay(
        new Date(next.getFullYear(), next.getMonth(), dayInMonth),
      );
      const clamped = clampToBounds(candidate, minDate, maxDate);
      const prevDate = prev.ownerKey === currentRangeKey ? prev.date : null;
      return prevDate && prevDate.getTime() === clamped.getTime()
        ? prev
        : { date: clamped, ownerKey: currentRangeKey };
    });
  };

  const canGo = (step: MonthStep) => {
    const next = startOfMonth(addMonths(visibleMonth, step));
    const bound = step < 0 ? minDate : maxDate;
    if (!bound) {
      return true;
    }
    const boundMonth = startOfMonth(normalizeDay(bound));
    return step < 0 ? !isBefore(next, boundMonth) : !isAfter(next, boundMonth);
  };
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { swiping, swipeHandlers } = useSwipeMonth({
    viewportRef,
    trackRef,
    month: visibleMonth,
    canGo,
    onSwipe: (step) => {
      // A swipe moves focus along only when it is in the days already. It
      // must not take focus from the date picker's input.
      if (!gridRef.current!.contains(getActiveElement(gridRef.current))) {
        hasInteractedRef.current = false;
      }
      if (step < 0) {
        goToPreviousMonth();
      } else {
        goToNextMonth();
      }
    },
  });

  // `current` is false for the neighbor months shown during a swipe.
  const renderWeeks = (month: Date, current: boolean) =>
    (current ? weeks : getWeeks(month, weekStartsOn, locale)).map(
      (week, weekIndex) => (
        // A row is its place in the month grid.
        // oxlint-disable-next-line react/no-array-index-key
        <div key={weekIndex} className={styles.gridRow} role="row">
          {week.map((day) => {
            if (!day) {
              return <MissingDay key="missing" />;
            }
            const { date, key, isOutsideMonth, label, dayOfMonth } = day;
            const isToday = today !== null && isSameDay(date, today);
            const disabled = isDisabled(date, minDate, maxDate, isDateDisabled);
            const isFocused =
              focusedDate && isSameDay(date, focusedDate) && !disabled;

            const isStart = start && isSameDay(date, start);
            const isEnd = end && isSameDay(date, end);
            const inRange =
              start &&
              end &&
              (isStart ||
                isEnd ||
                (isAfter(date, start) && isBefore(date, end)));

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                className={styles.dayCellButton}
                data-date={current ? key : undefined}
                onFocus={() => {
                  if (current && !isFocused) {
                    setFocusedDateState({ date, ownerKey: currentRangeKey });
                  }
                }}
                onClick={(event) => {
                  if (!event.defaultPrevented) {
                    commitRangeChange(date);
                  }
                }}
                disabled={disabled}
                aria-selected={inRange || isStart || isEnd || undefined}
                // An aria-label hides the text inside, so it says it all.
                aria-label={dayLabel(
                  label,
                  isStart && t('calendar.rangeStart'),
                  isEnd && t('calendar.rangeEnd'),
                  inRange && !isStart && !isEnd && t('calendar.inRange'),
                  isToday && t('calendar.today'),
                  isOutsideMonth && t('calendar.outsideMonth'),
                )}
                tabIndex={current && isFocused ? 0 : -1}
                data-outside={isOutsideMonth ? 'true' : undefined}
                data-today={isToday ? 'true' : undefined}
                data-disabled={disabled ? 'true' : undefined}
                data-range-start={isStart ? 'true' : undefined}
                data-range-end={isEnd ? 'true' : undefined}
                data-in-range={inRange ? 'true' : undefined}
              >
                {dayOfMonth}
              </button>
            );
          })}
        </div>
      ),
    );

  const monthLabel = formatCalendarText(visibleMonth, 'month', locale);

  return (
    <div
      {...rootProps}
      className={cx(styles.calendar, rootProps.className)}
      aria-label={ariaLabel}
      role="group"
      ref={forkedRef}
      onKeyDownCapture={(event) => {
        rootProps.onKeyDownCapture?.(event);
        markInteracted();
      }}
      onPointerDownCapture={(event) => {
        rootProps.onPointerDownCapture?.(event);
        markInteracted();
      }}
    >
      <div className={styles.header}>
        <MonthLabel id={labelId} locale={locale}>
          {monthLabel}
        </MonthLabel>
        <div className={styles.navButtons}>
          <button
            type="button"
            className={styles.navButton}
            aria-label={t('calendar.previousMonth')}
            // aria-disabled, not disabled: focus stays on the button when
            // the last month is reached with the keyboard. The click does
            // nothing there.
            aria-disabled={!canGo(-1) || undefined}
            onClick={(event) => {
              if (event.defaultPrevented) {
                return;
              }
              if (isKeyboardClick(event)) {
                hasInteractedRef.current = false;
              }
              goToPreviousMonth();
            }}
          >
            <IoIosArrowBack aria-hidden />
          </button>
          <button
            type="button"
            className={styles.navButton}
            aria-label={t('calendar.nextMonth')}
            aria-disabled={!canGo(1) || undefined}
            onClick={(event) => {
              if (event.defaultPrevented) {
                return;
              }
              if (isKeyboardClick(event)) {
                hasInteractedRef.current = false;
              }
              goToNextMonth();
            }}
          >
            <IoIosArrowForward aria-hidden />
          </button>
        </div>
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-labelledby={labelId}
        // Every day in the range is selected.
        aria-multiselectable="true"
        aria-readonly="true"
        onKeyDown={handleKeyDown}
        className={styles.grid}
        {...swipeHandlers}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label, index) => (
            // Narrow names can repeat, like S for Saturday and Sunday.
            // oxlint-disable-next-line react/no-array-index-key
            <div key={index} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        <div
          ref={viewportRef}
          className={styles.days}
          data-swiping={swiping || undefined}
        >
          <div ref={trackRef}>
            {swiping && canGo(-1) && (
              <MonthDays
                month={visibleMonth}
                step={-1}
                renderWeeks={renderWeeks}
              />
            )}
            {renderWeeks(visibleMonth, true)}
            {swiping && canGo(1) && (
              <MonthDays
                month={visibleMonth}
                step={1}
                renderWeeks={renderWeeks}
              />
            )}
          </div>
        </div>
      </div>

      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}
