import styles from './TimePicker.module.scss';

import {
  type CSSProperties,
  type ComponentProps,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { IoMdTime } from 'react-icons/io';

import { Button } from './Button';
import { canUseDOM } from './dom';
import { Input } from './Input';
import { cx, useForkedRef } from './utils';

/**
 * Parse a time string in HH:mm or HH:mm:ss format into hours, minutes, seconds.
 */
function parseTime(value: string | null): {
  hours: number;
  minutes: number;
  seconds: number;
} | null {
  if (!value) {
    return null;
  }
  const parts = value.split(':');
  if (parts.length < 2) {
    return null;
  }
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parts[2] ? parseInt(parts[2], 10) : 0;

  if (
    isNaN(hours) ||
    isNaN(minutes) ||
    isNaN(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return null;
  }

  return { hours, minutes, seconds };
}

/**
 * Format hours, minutes, and optionally seconds into a time string.
 */
function formatTime(
  hours: number,
  minutes: number,
  seconds?: number,
  showSeconds?: boolean,
): string {
  const h = String(hours).padStart(2, '0');
  const m = String(minutes).padStart(2, '0');
  if (showSeconds && seconds !== undefined) {
    const s = String(seconds).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }
  return `${h}:${m}`;
}

/**
 * Convert time to total minutes from midnight for comparison.
 */
function toMinutes(hours: number, minutes: number): number {
  return hours * 60 + minutes;
}

/**
 * Parse user input text into a time object.
 * Supports various formats: HH:mm, HH:mm:ss, H:mm, 12-hour with AM/PM, etc.
 */
function parseUserInput(input: string): {
  hours: number;
  minutes: number;
  seconds: number;
} | null {
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) {
    return null;
  }

  // Check for AM/PM suffix
  let isPM = false;
  let isAM = false;
  let timeStr = trimmed;

  if (trimmed.endsWith('PM') || trimmed.endsWith('P')) {
    isPM = true;
    timeStr = trimmed.replace(/\s*(PM|P)$/, '').trim();
  } else if (trimmed.endsWith('AM') || trimmed.endsWith('A')) {
    isAM = true;
    timeStr = trimmed.replace(/\s*(AM|A)$/, '').trim();
  }

  // Split by : or .
  const parts = timeStr.split(/[:.]/);
  if (parts.length < 1 || parts.length > 3) {
    return null;
  }

  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
  const seconds = parts[2] ? parseInt(parts[2], 10) : 0;

  if (isNaN(hours) || isNaN(minutes) || isNaN(seconds)) {
    return null;
  }

  // Convert 12-hour to 24-hour if AM/PM was specified
  if (isPM || isAM) {
    if (hours < 1 || hours > 12) {
      return null;
    }
    if (isPM && hours !== 12) {
      hours += 12;
    } else if (isAM && hours === 12) {
      hours = 0;
    }
  }

  // Validate ranges
  if (
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return null;
  }

  return { hours, minutes, seconds };
}

/**
 * Check if a time is within min/max bounds.
 */
function isTimeInBounds(
  hours: number,
  minutes: number,
  min?: { hours: number; minutes: number },
  max?: { hours: number; minutes: number },
): boolean {
  const time = toMinutes(hours, minutes);
  if (min && time < toMinutes(min.hours, min.minutes)) {
    return false;
  }
  if (max && time > toMinutes(max.hours, max.minutes)) {
    return false;
  }
  return true;
}

export interface TimePickerProps
  extends Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  /**
   * Time value in 24-hour `HH:mm` or `HH:mm:ss` format.
   */
  value?: string | null;
  /**
   * Called with the new time value or `null` when cleared.
   */
  onChange?: (value: string | null) => void;
  /**
   * Step in seconds between selectable times. Defaults to 60 (1 minute).
   * Used to determine minute intervals (e.g., step=300 shows 5-minute intervals).
   */
  step?: number;
  /**
   * Minimum time in `HH:mm` or `HH:mm:ss` format.
   */
  min?: string;
  /**
   * Maximum time in `HH:mm` or `HH:mm:ss` format.
   */
  max?: string;
  /**
   * Show seconds column in the picker. Defaults to false.
   */
  showSeconds?: boolean;
  /**
   * Use 12-hour format with AM/PM. Defaults to false (24-hour format).
   */
  use12Hour?: boolean;
}

/**
 * Custom time picker with a dropdown for selecting hours and minutes.
 *
 * The picker displays scrollable columns for hours and minutes (and optionally
 * seconds). It supports min/max constraints, step intervals, and both 12-hour
 * and 24-hour formats.
 */
export function TimePicker({
  value,
  onChange,
  step = 60,
  min,
  max,
  showSeconds = false,
  use12Hour = false,
  ref,
  onFocus,
  onClick,
  onKeyDown,
  inputClassName,
  ...inputProps
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [popoverStyles, setPopoverStyles] = useState<CSSProperties>();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const skipOpenOnFocusRef = useRef(false);
  const mergedRef = useForkedRef(ref, inputRef);

  // Parse the constraints
  const minParsed = useMemo(() => parseTime(min ?? null), [min]);
  const maxParsed = useMemo(() => parseTime(max ?? null), [max]);

  // Parse the current value
  const parsedValue = useMemo(() => parseTime(value ?? null), [value]);

  // Calculate minute step (from seconds step)
  const minuteStep = useMemo(() => Math.max(1, Math.floor(step / 60)), [step]);

  // Format the display value
  const formattedValue = useMemo(() => {
    if (!parsedValue) {
      return '';
    }
    const { hours, minutes, seconds } = parsedValue;
    if (use12Hour) {
      const period = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 || 12;
      const base = formatTime(h12, minutes, seconds, showSeconds);
      return `${base} ${period}`;
    }
    return formatTime(hours, minutes, seconds, showSeconds);
  }, [parsedValue, use12Hour, showSeconds]);

  // Track user text input state
  const [hasUserInput, setHasUserInput] = useState(false);
  const [textValue, setTextValue] = useState(formattedValue);

  // Track the previous value string to detect external changes
  const [prevValue, setPrevValue] = useState(value);

  // Selection state for the picker (temporary while picking)
  const [selectedHour, setSelectedHour] = useState<number>(
    parsedValue?.hours ?? 0,
  );
  const [selectedMinute, setSelectedMinute] = useState<number>(
    parsedValue?.minutes ?? 0,
  );
  const [selectedSecond, setSelectedSecond] = useState<number>(
    parsedValue?.seconds ?? 0,
  );
  const [selectedPeriod, setSelectedPeriod] = useState<'AM' | 'PM'>(
    parsedValue && parsedValue.hours >= 12 ? 'PM' : 'AM',
  );

  // Sync selection state when value changes externally (in render, not effect)
  if (value !== prevValue) {
    setPrevValue(value);
    setHasUserInput(false);
    setTextValue(formattedValue);
    if (parsedValue) {
      setSelectedHour(parsedValue.hours);
      setSelectedMinute(parsedValue.minutes);
      setSelectedSecond(parsedValue.seconds);
      setSelectedPeriod(parsedValue.hours >= 12 ? 'PM' : 'AM');
    }
  }

  // Generate hour options
  const hourOptions = useMemo(() => {
    if (use12Hour) {
      return Array.from({ length: 12 }, (_, i) => (i === 0 ? 12 : i));
    }
    return Array.from({ length: 24 }, (_, i) => i);
  }, [use12Hour]);

  // Generate minute options based on step
  const minuteOptions = useMemo(() => {
    const options: number[] = [];
    for (let m = 0; m < 60; m += minuteStep) {
      options.push(m);
    }
    return options;
  }, [minuteStep]);

  // Generate second options (always 0-59 in increments based on step)
  const secondOptions = useMemo(() => {
    if (!showSeconds) {
      return [];
    }
    const secondStep = step < 60 ? step : 1;
    const options: number[] = [];
    for (let s = 0; s < 60; s += secondStep) {
      options.push(s);
    }
    return options;
  }, [showSeconds, step]);

  // Convert 12-hour selection to 24-hour for validation/output
  const getActualHour = useCallback(
    (hour: number, period: 'AM' | 'PM'): number => {
      if (!use12Hour) {
        return hour;
      }
      if (period === 'AM') {
        return hour === 12 ? 0 : hour;
      }
      return hour === 12 ? 12 : hour + 12;
    },
    [use12Hour],
  );

  // Check if a time option is disabled
  const isHourDisabled = useCallback(
    (hour: number): boolean => {
      const actualHour = getActualHour(hour, selectedPeriod);
      // Check if any minute in this hour is valid
      return !minuteOptions.some((minute) =>
        isTimeInBounds(
          actualHour,
          minute,
          minParsed ?? undefined,
          maxParsed ?? undefined,
        ),
      );
    },
    [getActualHour, selectedPeriod, minuteOptions, minParsed, maxParsed],
  );

  const isMinuteDisabled = useCallback(
    (minute: number): boolean => {
      const actualHour = getActualHour(selectedHour, selectedPeriod);
      return !isTimeInBounds(
        actualHour,
        minute,
        minParsed ?? undefined,
        maxParsed ?? undefined,
      );
    },
    [getActualHour, selectedHour, selectedPeriod, minParsed, maxParsed],
  );

  const isPeriodDisabled = useCallback(
    (period: 'AM' | 'PM'): boolean => {
      // Check if any hour/minute combination is valid for this period
      return !hourOptions.some((hour) => {
        const actualHour = getActualHour(hour, period);
        return minuteOptions.some((minute) =>
          isTimeInBounds(
            actualHour,
            minute,
            minParsed ?? undefined,
            maxParsed ?? undefined,
          ),
        );
      });
    },
    [hourOptions, minuteOptions, getActualHour, minParsed, maxParsed],
  );

  // Commit the current selection
  const commitSelection = useCallback(() => {
    const actualHour = getActualHour(selectedHour, selectedPeriod);
    if (
      !isTimeInBounds(
        actualHour,
        selectedMinute,
        minParsed ?? undefined,
        maxParsed ?? undefined,
      )
    ) {
      return;
    }
    const timeString = formatTime(
      actualHour,
      selectedMinute,
      selectedSecond,
      showSeconds,
    );
    onChange?.(timeString);
    setHasUserInput(false);
    setOpen(false);
  }, [
    getActualHour,
    selectedHour,
    selectedPeriod,
    selectedMinute,
    selectedSecond,
    showSeconds,
    minParsed,
    maxParsed,
    onChange,
  ]);

  // Set to current time
  const setToNow = useCallback(() => {
    const now = new Date();
    const hours = now.getHours();
    const minutes =
      Math.floor(now.getMinutes() / minuteStep) * minuteStep;
    const seconds = now.getSeconds();

    if (use12Hour) {
      setSelectedHour(hours % 12 || 12);
      setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    } else {
      setSelectedHour(hours);
    }
    setSelectedMinute(minutes);
    setSelectedSecond(seconds);

    const timeString = formatTime(hours, minutes, seconds, showSeconds);
    onChange?.(timeString);
    setHasUserInput(false);
    setOpen(false);
  }, [minuteStep, use12Hour, showSeconds, onChange]);

  // Clear the value
  const clearValue = useCallback(() => {
    onChange?.(null);
    setHasUserInput(false);
    setOpen(false);
  }, [onChange]);

  // Parse and commit from text input
  const commitFromText = useCallback(() => {
    const parsed = parseUserInput(textValue);
    if (!parsed) {
      // Invalid input - reset to previous value
      setHasUserInput(false);
      setTextValue(formattedValue);
      return;
    }

    const { hours, minutes, seconds } = parsed;

    // Check bounds
    if (
      !isTimeInBounds(
        hours,
        minutes,
        minParsed ?? undefined,
        maxParsed ?? undefined,
      )
    ) {
      // Out of bounds - reset to previous value
      setHasUserInput(false);
      setTextValue(formattedValue);
      return;
    }

    // Commit the valid time
    const timeString = formatTime(hours, minutes, seconds, showSeconds);
    onChange?.(timeString);
    setHasUserInput(false);

    // Update selection state
    if (use12Hour) {
      setSelectedHour(hours % 12 || 12);
      setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    } else {
      setSelectedHour(hours);
    }
    setSelectedMinute(minutes);
    setSelectedSecond(seconds);
  }, [textValue, formattedValue, minParsed, maxParsed, showSeconds, use12Hour, onChange]);

  // Close on outside click
  useEffect(() => {
    if (!open || !canUseDOM) {
      return;
    }

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      const element = event.target as HTMLElement | null;
      if (!containerRef.current || !element) {
        return;
      }

      const isInsideInput = containerRef.current.contains(element);
      const isInsidePopover = popoverRef.current?.contains(element) ?? false;

      if (!isInsideInput && !isInsidePopover) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      setOpen(false);
      skipOpenOnFocusRef.current = true;
      inputRef.current?.focus();
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Reposition popover relative to the input when open
  useEffect(() => {
    if (!open || !canUseDOM) {
      return;
    }

    const updatePosition = () => {
      if (!inputRef.current || !popoverRef.current) {
        return;
      }

      const margin = 4;
      const inputRect = inputRef.current.getBoundingClientRect();
      const popRect = popoverRef.current.getBoundingClientRect();

      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      let top = inputRect.bottom + margin;
      const spaceBelow = viewportHeight - inputRect.bottom - margin;
      const spaceAbove = inputRect.top - margin;

      if (spaceBelow < popRect.height && spaceAbove > spaceBelow) {
        top = Math.max(margin, inputRect.top - margin - popRect.height);
      }

      let left = inputRect.left;
      const maxLeft = viewportWidth - popRect.width - margin;
      if (left > maxLeft) {
        left = Math.max(margin, maxLeft);
      }

      setPopoverStyles({
        top,
        left,
      });
    };

    updatePosition();

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  // Scroll selected options into view when popover opens
  const hourListRef = useRef<HTMLDivElement | null>(null);
  const minuteListRef = useRef<HTMLDivElement | null>(null);
  const secondListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    // Small delay to ensure the popover is rendered
    const timeout = setTimeout(() => {
      const scrollToSelected = (
        listRef: HTMLDivElement | null,
        selectedValue: number,
      ) => {
        if (!listRef) {
          return;
        }
        const selectedButton = listRef.querySelector(
          `[data-value="${selectedValue}"]`,
        ) as HTMLElement | null;
        if (selectedButton) {
          selectedButton.scrollIntoView({ block: 'center' });
        }
      };

      scrollToSelected(hourListRef.current, selectedHour);
      scrollToSelected(minuteListRef.current, selectedMinute);
      if (showSeconds) {
        scrollToSelected(secondListRef.current, selectedSecond);
      }
    }, 0);

    return () => clearTimeout(timeout);
  }, [open, selectedHour, selectedMinute, selectedSecond, showSeconds]);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
    }
    if (event.key === 'Enter') {
      if (hasUserInput) {
        commitFromText();
      } else {
        setOpen(true);
      }
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setHasUserInput(false);
      setTextValue(formattedValue);
    }
    onKeyDown?.(event);
  };

  const renderPopover = () => {
    if (!open || !canUseDOM) {
      return null;
    }

    return createPortal(
      <div
        ref={popoverRef}
        className={styles.popover}
        style={popoverStyles}
        role="dialog"
        aria-modal="false"
        aria-label="Time picker"
      >
        <div className={styles.popoverInner}>
          <div className={styles.timeColumns}>
            {/* Hours Column */}
            <div className={styles.timeColumn}>
              <div className={styles.columnLabel}>
                {use12Hour ? 'Hour' : 'HH'}
              </div>
              <div
                ref={hourListRef}
                className={styles.timeList}
                role="listbox"
                aria-label="Hours"
              >
                {hourOptions.map((hour) => {
                  const disabled = isHourDisabled(hour);
                  const selected = hour === selectedHour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      role="option"
                      className={styles.timeOption}
                      data-value={hour}
                      data-selected={selected || undefined}
                      data-disabled={disabled || undefined}
                      aria-selected={selected}
                      disabled={disabled}
                      onClick={() => {
                        if (!disabled) {
                          setSelectedHour(hour);
                        }
                      }}
                    >
                      {use12Hour
                        ? String(hour)
                        : String(hour).padStart(2, '0')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.divider} />

            {/* Minutes Column */}
            <div className={styles.timeColumn}>
              <div className={styles.columnLabel}>MM</div>
              <div
                ref={minuteListRef}
                className={styles.timeList}
                role="listbox"
                aria-label="Minutes"
              >
                {minuteOptions.map((minute) => {
                  const disabled = isMinuteDisabled(minute);
                  const selected = minute === selectedMinute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      role="option"
                      className={styles.timeOption}
                      data-value={minute}
                      data-selected={selected || undefined}
                      data-disabled={disabled || undefined}
                      aria-selected={selected}
                      disabled={disabled}
                      onClick={() => {
                        if (!disabled) {
                          setSelectedMinute(minute);
                        }
                      }}
                    >
                      {String(minute).padStart(2, '0')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seconds Column (optional) */}
            {showSeconds && (
              <>
                <div className={styles.divider} />
                <div className={styles.timeColumn}>
                  <div className={styles.columnLabel}>SS</div>
                  <div
                    ref={secondListRef}
                    className={styles.timeList}
                    role="listbox"
                    aria-label="Seconds"
                  >
                    {secondOptions.map((second) => {
                      const selected = second === selectedSecond;
                      return (
                        <button
                          key={second}
                          type="button"
                          role="option"
                          className={styles.timeOption}
                          data-value={second}
                          data-selected={selected || undefined}
                          aria-selected={selected}
                          onClick={() => setSelectedSecond(second)}
                        >
                          {String(second).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* AM/PM Column (for 12-hour format) */}
            {use12Hour && (
              <>
                <div className={styles.divider} />
                <div className={styles.timeColumn}>
                  <div className={styles.columnLabel}>&nbsp;</div>
                  <div
                    className={styles.timeList}
                    role="listbox"
                    aria-label="Period"
                  >
                    {(['AM', 'PM'] as const).map((period) => {
                      const disabled = isPeriodDisabled(period);
                      const selected = period === selectedPeriod;
                      return (
                        <button
                          key={period}
                          type="button"
                          role="option"
                          className={styles.timeOption}
                          data-selected={selected || undefined}
                          data-disabled={disabled || undefined}
                          aria-selected={selected}
                          disabled={disabled}
                          onClick={() => {
                            if (!disabled) {
                              setSelectedPeriod(period);
                            }
                          }}
                        >
                          {period}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.clearButton}
              onClick={clearValue}
            >
              Clear
            </button>
            <button
              type="button"
              className={styles.nowButton}
              onClick={setToNow}
            >
              Now
            </button>
            <Button
              type="button"
              size="s"
              onClick={commitSelection}
            >
              OK
            </Button>
          </div>
        </div>
      </div>,
      document.body,
    );
  };

  return (
    <div className={styles.root} ref={containerRef}>
      <Input
        {...inputProps}
        ref={mergedRef}
        type="text"
        value={hasUserInput ? textValue : formattedValue}
        onChange={(event) => {
          setHasUserInput(true);
          setTextValue(event.currentTarget.value);
        }}
        onBlur={() => {
          if (hasUserInput) {
            commitFromText();
          }
        }}
        onFocus={(event) => {
          if (skipOpenOnFocusRef.current) {
            skipOpenOnFocusRef.current = false;
            onFocus?.(event);
            return;
          }
          setOpen(true);
          onFocus?.(event);
        }}
        onClick={(event) => {
          setOpen(true);
          onClick?.(event);
        }}
        onKeyDown={handleInputKeyDown}
        endAdornment={
          <Button
            tabIndex={-1}
            variant="text"
            style={{ fontSize: 24, lineHeight: 1, padding: 0 }}
            onClick={() => setOpen((prev) => !prev)}
          >
            <IoMdTime />
          </Button>
        }
        inputClassName={cx(inputClassName)}
      />

      {renderPopover()}
    </div>
  );
}
