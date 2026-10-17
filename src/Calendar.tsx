import styles from './Calendar.module.scss';

import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type Locale,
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
   * Locale to use for month and weekday names.
   */
  locale?: Locale;
  /**
   * Day the week starts on. 0 = Sunday, 1 = Monday, ...
   */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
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

export function Calendar({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartsOn = 1,
  'aria-label': ariaLabel = 'Calendar',
  caption,
  autoFocus = false,
}: CalendarProps) {
  const selectedDate = value ?? null;
  // Compared by time, so a new Date object for the same moment, for example
  // from a parent re-render, does not count as a change.
  const selectedTime = selectedDate?.getTime() ?? null;
  const [prevSelectedTime, setPrevSelectedTime] = useState<number | null>(null);

  const [visibleMonth, setVisibleMonth] = useState<Date>(() => {
    const base = selectedDate ?? new Date();
    return startOfMonth(base);
  });

  const [focusedDate, setFocusedDate] = useState<Date | null>(() =>
    selectedDate ? normalizeDay(selectedDate) : normalizeDay(new Date()),
  );

  if (selectedDate && selectedTime !== prevSelectedTime) {
    setPrevSelectedTime(selectedTime);
    setVisibleMonth(startOfMonth(selectedDate));
    // Arrow keys continue from the new date, not from where focus was.
    setFocusedDate(normalizeDay(selectedDate));
  }

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(visibleMonth), {
      weekStartsOn,
      locale,
    });
    const end = endOfWeek(endOfMonth(visibleMonth), { weekStartsOn, locale });

    const days: DayCell[] = [];
    let current = start;
    while (current <= end) {
      days.push({
        date: current,
        isOutsideMonth: !isSameMonth(current, visibleMonth),
      });
      current = addDays(current, 1);
    }

    const weeksArray: DayCell[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeksArray.push(days.slice(i, i + 7));
    }

    return weeksArray;
  }, [visibleMonth, weekStartsOn, locale]);

  const weekdayLabels = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn, locale });
    return Array.from({ length: 7 }).map((_, index) => {
      const date = addDays(start, index);
      return format(date, 'EEE', { locale });
    });
  }, [weekStartsOn, locale]);

  const labelId = useId();

  /**
   * Roving focus: keep track of day buttons and move DOM focus in sync with
   * the logical focused date so arrow-key navigation is visible and
   * screen-reader friendly.
   */
  const dayRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  const registerDayRef =
    (date: Date) =>
    (node: HTMLButtonElement | null): void => {
      const key = date.getTime();
      if (node) {
        dayRefs.current.set(key, node);
      } else {
        dayRefs.current.delete(key);
      }
    };

  const focusDay = useCallback(
    (date: Date | null, dayRefsMap: Map<number, HTMLButtonElement | null>) => {
      if (!date) {
        return;
      }
      const key = normalizeDay(date).getTime();
      const node = dayRefsMap.get(key);
      if (node && node !== document.activeElement) {
        node.focus();
      }
    },
    [],
  );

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
    focusDay(focusedDate, dayRefs.current);
  }, [focusedDate, focusDay]);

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
      focusDay(selectedDate, dayRefs.current);
    } else if (focusedDate) {
      focusDay(focusedDate, dayRefs.current);
    }
  }, [autoFocus, selectedDate, focusedDate, focusDay]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!focusedDate) {
      return;
    }

    let nextDate: Date | null = null;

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
        const start = startOfWeek(focusedDate, { weekStartsOn, locale });
        nextDate = start;
        break;
      }
      case 'End': {
        const end = endOfWeek(focusedDate, { weekStartsOn, locale });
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

    if (nextDate) {
      event.preventDefault();
      const clamped = clampToBounds(nextDate, minDate, maxDate);
      setFocusedDate(clamped);
      setVisibleMonth(startOfMonth(clamped));
    }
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
        const base =
          prev ??
          (selectedDate
            ? normalizeDay(selectedDate)
            : normalizeDay(new Date()));
        const end = endOfMonth(month);
        const dayInMonth = Math.min(base.getDate(), end.getDate());
        const candidate = normalizeDay(
          new Date(month.getFullYear(), month.getMonth(), dayInMonth),
        );
        const clamped = clampToBounds(candidate, minDate, maxDate);
        return prev && prev.getTime() === clamped.getTime() ? prev : clamped;
      });
    },
    [maxDate, minDate, selectedDate],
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

  const monthLabel = format(visibleMonth, 'MMMM yyyy', { locale });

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
        role="grid"
        aria-labelledby={labelId}
        aria-readonly="true"
        onKeyDown={handleKeyDown}
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label) => (
            <div key={label} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className={styles.gridRow} role="row">
            {week.map(({ date, isOutsideMonth }) => {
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
                  ref={registerDayRef(date)}
                  onClick={() => {
                    if (disabled) {
                      return;
                    }
                    onChange?.(date);
                    setFocusedDate(date);
                  }}
                  disabled={disabled}
                  aria-selected={selected || undefined}
                  aria-label={format(date, 'PPP', { locale })}
                  tabIndex={isFocused ? 0 : -1}
                  data-selected={selected ? 'true' : undefined}
                  data-outside={isOutsideMonth ? 'true' : undefined}
                  data-today={isToday(date) ? 'true' : undefined}
                  data-disabled={disabled ? 'true' : undefined}
                >
                  {format(date, 'd', { locale })}
                  <VisuallyHidden as="span">
                    {selected ? ' selected' : ''}
                    {isToday(date) ? ' today' : ''}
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
  locale,
  weekStartsOn = 1,
  'aria-label': ariaLabel = 'Date range',
  caption,
}: DateRangeCalendarProps) {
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
    date: Date | null;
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
      locale,
    });
    const endOfVisible = endOfWeek(endOfMonth(visibleMonth), {
      weekStartsOn,
      locale,
    });

    const days: DayCell[] = [];
    let current = startOfVisible;
    while (current <= endOfVisible) {
      days.push({
        date: current,
        isOutsideMonth: !isSameMonth(current, visibleMonth),
      });
      current = addDays(current, 1);
    }

    const weeksArray: DayCell[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeksArray.push(days.slice(i, i + 7));
    }

    return weeksArray;
  }, [visibleMonth, weekStartsOn, locale]);

  const weekdayLabels = useMemo(() => {
    const startOfWeekDate = startOfWeek(new Date(), { weekStartsOn, locale });
    return Array.from({ length: 7 }).map((_, index) => {
      const date = addDays(startOfWeekDate, index);
      return format(date, 'EEE', { locale });
    });
  }, [weekStartsOn, locale]);

  const labelId = useId();
  const dayRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  const registerDayRef =
    (date: Date) =>
    (node: HTMLButtonElement | null): void => {
      if (!dayRefs.current) {
        return;
      }
      const key = date.getTime();
      if (node) {
        dayRefs.current.set(key, node);
      } else {
        dayRefs.current.delete(key);
      }
    };

  const focusDay = useCallback(
    (date: Date | null, dayRefsMap: Map<number, HTMLButtonElement | null>) => {
      if (!date) {
        return;
      }
      const key = normalizeDay(date).getTime();
      const node = dayRefsMap.get(key);
      if (node && node !== document.activeElement) {
        node.focus();
      }
    },
    [],
  );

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

    focusDay(focusedDate, dayRefs.current);
  }, [focusedDate, focusDay, dayRefs]);

  const commitRangeChange = (nextDate: Date) => {
    const committed = normalizeDay(nextDate);
    if (isDisabled(committed, minDate, maxDate, isDateDisabled)) {
      return;
    }

    let nextRange: DateRange;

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

    const nextRangeKey = `${nextRange.start?.getTime() ?? 'null'}-${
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
    if (!focusedDate) {
      return;
    }

    let nextDate: Date | null = null;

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
        const startOfWeekDate = startOfWeek(focusedDate, {
          weekStartsOn,
          locale,
        });
        nextDate = startOfWeekDate;
        break;
      }
      case 'End': {
        const endOfWeekDate = endOfWeek(focusedDate, { weekStartsOn, locale });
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

    if (nextDate) {
      event.preventDefault();
      const clamped = clampToBounds(nextDate, minDate, maxDate);
      setFocusedDateState({ date: clamped, ownerKey: currentRangeKey });
      setVisibleMonthState({
        month: startOfMonth(clamped),
        ownerKey: currentRangeKey,
      });
    }
  };

  const goToPreviousMonth = () => {
    const minMonth = minDate ? startOfMonth(normalizeDay(minDate)) : null;
    const next = startOfMonth(addMonths(visibleMonth, -1));
    if (minMonth && isBefore(next, minMonth)) {
      return;
    }

    setVisibleMonthState({ month: next, ownerKey: currentRangeKey });
    setFocusedDateState((prev) => {
      const base = prev.date ?? selectionBase;
      const endOfNextMonth = endOfMonth(next);
      const dayInMonth = Math.min(base.getDate(), endOfNextMonth.getDate());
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
      const base = prev.date ?? selectionBase;
      const endOfNextMonth = endOfMonth(next);
      const dayInMonth = Math.min(base.getDate(), endOfNextMonth.getDate());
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

  const monthLabel = format(visibleMonth, 'MMMM yyyy', { locale });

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
        role="grid"
        aria-labelledby={labelId}
        aria-readonly="true"
        onKeyDown={handleKeyDown}
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        tabIndex={0}
      >
        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdayLabels.map((label) => (
            <div key={label} className={styles.weekdayCell}>
              {label}
            </div>
          ))}
        </div>

        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className={styles.gridRow} role="row">
            {week.map(({ date, isOutsideMonth }) => {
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
                  ref={registerDayRef(date)}
                  onClick={() => commitRangeChange(date)}
                  disabled={disabled}
                  aria-selected={inRange || isStart || isEnd || undefined}
                  aria-label={format(date, 'PPP', { locale })}
                  tabIndex={isFocused ? 0 : -1}
                  data-outside={isOutsideMonth ? 'true' : undefined}
                  data-today={isToday(date) ? 'true' : undefined}
                  data-disabled={disabled ? 'true' : undefined}
                  data-range-start={isStart ? 'true' : undefined}
                  data-range-end={isEnd ? 'true' : undefined}
                  data-in-range={inRange ? 'true' : undefined}
                >
                  {format(date, 'd', { locale })}
                  <VisuallyHidden as="span">
                    {isStart ? ' range start' : ''}
                    {isEnd ? ' range end' : ''}
                    {inRange && !isStart && !isEnd ? ' in range' : ''}
                    {isToday(date) ? ' today' : ''}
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
