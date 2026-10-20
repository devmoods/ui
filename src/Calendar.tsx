import styles from './Calendar.module.scss';

import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useCallback,
} from 'react';
import { IoIosArrowBack, IoIosArrowForward } from 'react-icons/io';

import {
  type DateLocale,
  formatCalendarText,
  formatWeekdays,
  getWeekStart,
  localeCode,
  type WeekDay,
} from './dateLocale';
import { useLocale } from './LocaleProvider';
import { VisuallyHidden } from './VisuallyHidden';

export interface CalendarProps {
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

interface DayCell {
  date: Date;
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

function clampToBounds(date: Date, minDate?: Date, maxDate?: Date) {
  const next = normalizeDay(date);
  const min = minDate ? normalizeDay(minDate) : undefined;
  const max = maxDate ? normalizeDay(maxDate) : undefined;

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

// Day buttons are found when needed, instead of keeping a ref to each one.
function focusDay(grid: HTMLElement, date: Date) {
  const node = grid.querySelector<HTMLButtonElement>(
    `[data-date="${normalizeDay(date).getTime()}"]`,
  );
  if (node && node !== document.activeElement) {
    node.focus();
  }
}

export function Calendar({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn: weekStartsOnProp,
  'aria-label': ariaLabel = 'Calendar',
  caption,
  autoFocus = false,
}: CalendarProps) {
  const contextLocale = useLocale();
  const locale = localeProp ?? contextLocale;
  const weekStartsOn = weekStartsOnProp ?? getWeekStart(localeCode(locale));
  const selectedDate = value ?? null;
  // Compared by time, so a new Date object for the same moment, for example
  // from a parent re-render, does not count as a change.
  const selectedTime = selectedDate?.getTime() ?? null;
  const [prevSelectedTime, setPrevSelectedTime] = useState<number | null>(null);

  const [visibleMonth, setVisibleMonth] = useState<Date>(() => {
    const base = selectedDate ?? new Date();
    return startOfMonth(base);
  });

  const [focusedDate, setFocusedDate] = useState<Date>(() =>
    selectedDate ? normalizeDay(selectedDate) : normalizeDay(new Date()),
  );

  if (selectedDate && selectedTime !== prevSelectedTime) {
    setPrevSelectedTime(selectedTime);
    setVisibleMonth(startOfMonth(selectedDate));
    // Arrow keys continue from the new date, not from where focus was.
    setFocusedDate(normalizeDay(selectedDate));
  }

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(visibleMonth), { weekStartsOn });
    const end = endOfWeek(endOfMonth(visibleMonth), { weekStartsOn });

    const days: DayCell[] = [];
    let current = start;
    while (current <= end) {
      days.push({
        date: current,
        isOutsideMonth: !isSameMonth(current, visibleMonth),
        label: formatCalendarText(current, 'day', locale),
        dayOfMonth: String(current.getDate()),
      });
      current = addDays(current, 1);
    }

    const weeksArray: DayCell[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeksArray.push(days.slice(i, i + 7));
    }

    return weeksArray;
  }, [visibleMonth, weekStartsOn, locale]);

  const weekdayLabels = useMemo(
    () => formatWeekdays(startOfWeek(new Date(), { weekStartsOn }), locale),
    [weekStartsOn, locale],
  );

  const labelId = useId();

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
    focusDay(gridRef.current!, focusedDate);
  }, [focusedDate]);

  // Optionally autofocus when the calendar is first mounted, or when
  // `autoFocus` turns on. Only once, so arrow keys can move focus away from
  // the selected day afterwards.
  const hasAutoFocusedRef = useRef(false);
  useEffect(() => {
    if (!autoFocus) {
      hasAutoFocusedRef.current = false;
      return;
    }
    if (hasAutoFocusedRef.current) {
      return;
    }
    hasAutoFocusedRef.current = true;
    if (selectedDate) {
      focusDay(gridRef.current!, selectedDate);
    } else {
      focusDay(gridRef.current!, focusedDate);
    }
  }, [autoFocus, selectedDate, focusedDate]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let nextDate: Date;

    switch (event.key) {
      case 'ArrowLeft':
        nextDate = addDays(focusedDate, -1);
        break;
      case 'ArrowRight':
        nextDate = addDays(focusedDate, 1);
        break;
      case 'ArrowUp':
        nextDate = addDays(focusedDate, -7);
        break;
      case 'ArrowDown':
        nextDate = addDays(focusedDate, 7);
        break;
      case 'PageUp':
        nextDate = addMonths(focusedDate, event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        nextDate = addMonths(focusedDate, event.shiftKey ? 12 : 1);
        break;
      case 'Home': {
        const start = startOfWeek(focusedDate, { weekStartsOn });
        nextDate = start;
        break;
      }
      case 'End': {
        const end = endOfWeek(focusedDate, { weekStartsOn });
        nextDate = end;
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const committed = normalizeDay(focusedDate);
        if (!isDisabled(committed, minDate, maxDate, isDateDisabled)) {
          onChange?.(committed);
        }
        return;
      }
      default:
        return;
    }

    event.preventDefault();
    const clamped = clampToBounds(nextDate, minDate, maxDate);
    setFocusedDate(clamped);
    setVisibleMonth(startOfMonth(clamped));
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
    setVisibleMonth((month) => {
      const next = startOfMonth(addMonths(month, -1));
      if (minMonth && isBefore(next, minMonth)) {
        return month;
      }
      moveFocusToMonth(next);
      return next;
    });
  };

  const goToNextMonth = () => {
    setVisibleMonth((month) => {
      const next = startOfMonth(addMonths(month, 1));
      if (maxMonth && isAfter(next, maxMonth)) {
        return month;
      }
      moveFocusToMonth(next);
      return next;
    });
  };

  const monthLabel = formatCalendarText(visibleMonth, 'month', locale);

  return (
    <div
      className={styles.calendar}
      aria-label={ariaLabel}
      role="group"
      onKeyDownCapture={markInteracted}
      onPointerDownCapture={markInteracted}
    >
      <div className={styles.header}>
        <div className={styles.monthLabel} id={labelId}>
          {monthLabel}
        </div>
        <div className={styles.navButtons} aria-hidden="true">
          <button
            type="button"
            className={styles.navButton}
            onClick={goToPreviousMonth}
          >
            <IoIosArrowBack aria-hidden />
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={goToNextMonth}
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
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label, index) => (
            // Narrow names can repeat, like S for Saturday and Sunday.
            <div key={index} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className={styles.gridRow} role="row">
            {week.map(({ date, isOutsideMonth, label, dayOfMonth }) => {
              const today = isToday(date);
              const selected = selectedDate && isSameDay(date, selectedDate);
              const disabled = isDisabled(
                date,
                minDate,
                maxDate,
                isDateDisabled,
              );
              const isFocused =
                focusedDate && isSameDay(date, focusedDate) && !disabled;

              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  role="gridcell"
                  className={styles.dayCellButton}
                  data-date={date.getTime()}
                  onClick={() => {
                    onChange?.(date);
                    setFocusedDate(date);
                  }}
                  disabled={disabled}
                  aria-selected={selected || undefined}
                  aria-label={label}
                  tabIndex={isFocused ? 0 : -1}
                  data-selected={selected ? 'true' : undefined}
                  data-outside={isOutsideMonth ? 'true' : undefined}
                  data-today={today ? 'true' : undefined}
                  data-disabled={disabled ? 'true' : undefined}
                >
                  {dayOfMonth}
                  <VisuallyHidden as="span">
                    {selected ? ' selected' : ''}
                    {today ? ' today' : ''}
                    {isOutsideMonth ? ' outside current month' : ''}
                  </VisuallyHidden>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}

export function DateRangeCalendar({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn: weekStartsOnProp,
  'aria-label': ariaLabel = 'Date range',
  caption,
}: DateRangeCalendarProps) {
  const contextLocale = useLocale();
  const locale = localeProp ?? contextLocale;
  const weekStartsOn = weekStartsOnProp ?? getWeekStart(localeCode(locale));
  const range = value ?? { start: null, end: null };
  const { start, end } = range;

  const selectionBase = useMemo(
    () => normalizeDay(start ?? end ?? new Date()),
    [start, end],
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

  const [visibleMonthState, setVisibleMonthState] = useState<{
    month: Date;
    ownerKey: string;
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

  const visibleMonth =
    visibleMonthState.ownerKey === currentRangeKey
      ? visibleMonthState.month
      : derivedVisibleMonth;

  const focusedDate =
    focusedDateState.ownerKey === currentRangeKey
      ? focusedDateState.date
      : selectionBase;

  const weeks = useMemo(() => {
    const startOfVisible = startOfWeek(startOfMonth(visibleMonth), {
      weekStartsOn,
    });
    const endOfVisible = endOfWeek(endOfMonth(visibleMonth), { weekStartsOn });

    const days: DayCell[] = [];
    let current = startOfVisible;
    while (current <= endOfVisible) {
      days.push({
        date: current,
        isOutsideMonth: !isSameMonth(current, visibleMonth),
        label: formatCalendarText(current, 'day', locale),
        dayOfMonth: String(current.getDate()),
      });
      current = addDays(current, 1);
    }

    const weeksArray: DayCell[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeksArray.push(days.slice(i, i + 7));
    }

    return weeksArray;
  }, [visibleMonth, weekStartsOn, locale]);

  const weekdayLabels = useMemo(
    () => formatWeekdays(startOfWeek(new Date(), { weekStartsOn }), locale),
    [weekStartsOn, locale],
  );

  const labelId = useId();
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

    focusDay(gridRef.current!, focusedDate);
  }, [focusedDate]);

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
    let nextDate: Date;

    switch (event.key) {
      case 'ArrowLeft':
        nextDate = addDays(focusedDate, -1);
        break;
      case 'ArrowRight':
        nextDate = addDays(focusedDate, 1);
        break;
      case 'ArrowUp':
        nextDate = addDays(focusedDate, -7);
        break;
      case 'ArrowDown':
        nextDate = addDays(focusedDate, 7);
        break;
      case 'PageUp':
        nextDate = addMonths(focusedDate, event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        nextDate = addMonths(focusedDate, event.shiftKey ? 12 : 1);
        break;
      case 'Home': {
        const startOfWeekDate = startOfWeek(focusedDate, { weekStartsOn });
        nextDate = startOfWeekDate;
        break;
      }
      case 'End': {
        const endOfWeekDate = endOfWeek(focusedDate, { weekStartsOn });
        nextDate = endOfWeekDate;
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();
        commitRangeChange(focusedDate);
        return;
      }
      default:
        return;
    }

    event.preventDefault();
    const clamped = clampToBounds(nextDate, minDate, maxDate);
    setFocusedDateState({ date: clamped, ownerKey: currentRangeKey });
    setVisibleMonthState({
      month: startOfMonth(clamped),
      ownerKey: currentRangeKey,
    });
  };

  const goToPreviousMonth = () => {
    const minMonth = minDate ? startOfMonth(normalizeDay(minDate)) : null;
    const next = startOfMonth(addMonths(visibleMonth, -1));
    if (minMonth && isBefore(next, minMonth)) {
      return;
    }

    setVisibleMonthState({ month: next, ownerKey: currentRangeKey });
    setFocusedDateState((prev) => {
      const endOfNextMonth = endOfMonth(next);
      const dayInMonth = Math.min(
        prev.date.getDate(),
        endOfNextMonth.getDate(),
      );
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

    setVisibleMonthState({ month: next, ownerKey: currentRangeKey });
    setFocusedDateState((prev) => {
      const endOfNextMonth = endOfMonth(next);
      const dayInMonth = Math.min(
        prev.date.getDate(),
        endOfNextMonth.getDate(),
      );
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

  const monthLabel = formatCalendarText(visibleMonth, 'month', locale);

  return (
    <div
      className={styles.calendar}
      aria-label={ariaLabel}
      role="group"
      onKeyDownCapture={markInteracted}
      onPointerDownCapture={markInteracted}
    >
      <div className={styles.header}>
        <div className={styles.monthLabel} id={labelId}>
          {monthLabel}
        </div>
        <div className={styles.navButtons} aria-hidden="true">
          <button
            type="button"
            className={styles.navButton}
            onClick={goToPreviousMonth}
          >
            <IoIosArrowBack aria-hidden />
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={goToNextMonth}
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
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label, index) => (
            // Narrow names can repeat, like S for Saturday and Sunday.
            <div key={index} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className={styles.gridRow} role="row">
            {week.map(({ date, isOutsideMonth, label, dayOfMonth }) => {
              const today = isToday(date);
              const disabled = isDisabled(
                date,
                minDate,
                maxDate,
                isDateDisabled,
              );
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
                  key={date.toISOString()}
                  type="button"
                  role="gridcell"
                  className={styles.dayCellButton}
                  data-date={date.getTime()}
                  onClick={() => commitRangeChange(date)}
                  disabled={disabled}
                  aria-selected={inRange || isStart || isEnd || undefined}
                  aria-label={label}
                  tabIndex={isFocused ? 0 : -1}
                  data-outside={isOutsideMonth ? 'true' : undefined}
                  data-today={today ? 'true' : undefined}
                  data-disabled={disabled ? 'true' : undefined}
                  data-range-start={isStart ? 'true' : undefined}
                  data-range-end={isEnd ? 'true' : undefined}
                  data-in-range={inRange ? 'true' : undefined}
                >
                  {dayOfMonth}
                  <VisuallyHidden as="span">
                    {isStart ? ' range start' : ''}
                    {isEnd ? ' range end' : ''}
                    {inRange && !isStart && !isEnd ? ' in range' : ''}
                    {today ? ' today' : ''}
                    {isOutsideMonth ? ' outside current month' : ''}
                  </VisuallyHidden>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}
