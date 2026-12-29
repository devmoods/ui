import styles from './TimePicker.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ComponentProps,
  type KeyboardEvent,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { IoMdTime } from 'react-icons/io';

import { getActiveElement } from './activeElement';
import { Button } from './Button';
import {
  type DayPeriod,
  formatTime12,
  getDayPeriods,
  parseTypedTime,
  uses12Hours,
} from './dateLocale';
import { FormValue } from './FormValue';
import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { isControlled } from './isControlled';
import { LocaleTexts } from './LocaleTexts';
import { OverlayPortal } from './OverlayPortal';
import { revealFocusInPopup } from './revealInPopup';
import { ThemeScopeContext } from './themeScopeContext';
import { useIsPartOfField, useTypedText } from './typedTextContext';
import { isDisabledField, useOnDisabled } from './useDisabledField';
import { isResetting, useDeferBlurOnReset, useFormReset } from './useFormReset';
import { useLocaleProp } from './useLocaleProp';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSaveBeforeSubmit } from './useSaveBeforeSubmit';
import { useText } from './useText';
import { useTextBeforeHydration } from './useTextBeforeHydration';
import { cx, useForkedRef } from './utils';
import { ViewActiveContext } from './viewActiveContext';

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

interface Time {
  hours: number;
  minutes: number;
  seconds: number;
}

/** Seconds from midnight. */
function toSeconds({ hours, minutes, seconds }: Time): number {
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Whether a time from `from` to `to` is inside min and max. With the same
 * time for both, whether that time is.
 */
function isInBounds(
  from: Time,
  to: Time,
  min: Time | null,
  max: Time | null,
): boolean {
  return (
    (!min || toSeconds(to) >= toSeconds(min)) &&
    (!max || toSeconds(from) <= toSeconds(max))
  );
}

/** Without the seconds column, a picked time is at :00. */
function asPicked(time: Time, showSeconds: boolean): Time {
  return showSeconds ? time : { ...time, seconds: 0 };
}

function isTimeInBounds(time: Time, min: Time | null, max: Time | null) {
  return isInBounds(time, time, min, max);
}

/**
 * The time in the columns that is inside min and max and nearest to `time`,
 * or null when no time is allowed.
 */
function nearestTimeInBounds(
  time: Time,
  minuteOptions: number[],
  secondOptions: number[],
  min: Time | null,
  max: Time | null,
): Time | null {
  const target = toSeconds(time);
  const lastSecond = secondOptions[secondOptions.length - 1]!;
  let nearest: Time | null = null;
  let nearestDistance = Infinity;

  for (let hours = 0; hours < 24; hours++) {
    for (const minutes of minuteOptions) {
      // Skip a minute when none of its seconds can be nearer.
      const start = toSeconds({ hours, minutes, seconds: 0 });
      const end = start + lastSecond;
      const minuteDistance =
        target < start ? start - target : target > end ? target - end : 0;
      if (minuteDistance >= nearestDistance) {
        continue;
      }
      for (const seconds of secondOptions) {
        const option = { hours, minutes, seconds };
        const distance = Math.abs(start + seconds - target);
        if (distance < nearestDistance && isTimeInBounds(option, min, max)) {
          nearest = option;
          nearestDistance = distance;
        }
      }
    }
  }
  return nearest;
}

export interface TimePickerProps extends Omit<
  ComponentProps<typeof Input>,
  'type' | 'value' | 'defaultValue' | 'onChange'
> {
  /**
   * Time value in 24-hour `HH:mm` or `HH:mm:ss` format. With `value`, the
   * field is controlled.
   */
  value?: string | null;
  /** The first time of a field that keeps its own value. */
  defaultValue?: string | null;
  /**
   * Called with the new time value or `null` when cleared.
   */
  onChange?: (value: string | null) => void;
  /**
   * The name in a form. It sends the time like `14:30` in every locale, and
   * not the text in the field.
   */
  name?: string;
  /**
   * Step in seconds between selectable times. Defaults to 60 (1 minute).
   * Used to determine minute intervals (e.g., step=300 shows 5-minute intervals).
   * A step of 0, below 0 or NaN counts as 60. A typed time between two
   * steps moves to the nearest step.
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
   * Use 12-hour format, with the locale's names for AM and PM, like
   * `2:30 PM` or `오후 2:30`. Defaults to what is normal in the locale, or 24
   * hours without a locale.
   */
  use12Hour?: boolean;
  /**
   * A language tag, like `en-US`. Defaults to the locale from
   * `LocaleProvider`. Sets the default for `use12Hour`.
   */
  locale?: string;
}

/** The hour as the hour column shows it: 1-12 in 12-hour mode. */
function toPickerHour(hours: number, use12Hour: boolean): number {
  return use12Hour ? hours % 12 || 12 : hours;
}

/** A 1-12 hour and a period as a 0-23 hour. */
function to24Hour(hour: number, period: DayPeriod): number {
  return (hour % 12) + (period === 'PM' ? 12 : 0);
}

function focusAndReveal(option: HTMLElement) {
  option.focus();
  option.scrollIntoView({ block: 'nearest' });
}

/**
 * Focus in the picker when it opens. It is next to the field the user is
 * at, so the page does not scroll. Only the column does, and the picker,
 * when it is higher than the window has room for.
 */
function focusInPopup(element: HTMLElement, popup: HTMLElement | null) {
  element.focus({ preventScroll: true });
  revealFocusInPopup(element.parentElement);
  revealFocusInPopup(popup);
}

function TimePickerContent({
  controlled,
  value: valueProp,
  defaultValue = null,
  onChange,
  step = 60,
  min,
  max,
  showSeconds = false,
  use12Hour: use12HourProp,
  locale: localeProp,
  ref,
  onFocus,
  onBlur,
  onClick,
  onKeyDown,
  inputClassName,
  // On the outer element, so they place the whole picker, like in a flex
  // row.
  className,
  style,
  size,
  name,
  ...inputProps
}: TimePickerProps & { controlled: boolean }) {
  const t = useText();
  const [ownValue, setOwnValue] = useState(defaultValue);
  const value = controlled ? valueProp : ownValue;
  const locale = useLocaleProp(localeProp);
  const use12Hour = use12HourProp ?? uses12Hours(locale);
  const dayPeriods = getDayPeriods(locale);
  const [open, setOpen] = useState(false);
  // Focus moves into the time columns only when the picker is opened on
  // purpose, with the button or the keyboard. When the input is clicked or
  // focused, focus stays in the input so the user can type a time.
  const [focusColumnsOnOpen, setFocusColumnsOnOpen] = useState(false);

  const labelId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const skipOpenOnFocusRef = useRef(false);
  // Set on a press inside the popover so input blur does not
  // commit typed text before the click in the popover runs.
  const pressInPopoverRef = useRef(false);
  // Typed text that the blur did not save, as focus went into the picker.
  const saveOnCloseRef = useRef(false);
  // Also in state, so the picker follows a new element in the field, like
  // when `multiline` turns it into a textarea.
  const [inputElement, setInputElement] = useState<HTMLInputElement | null>(
    null,
  );
  const mergedRef = useForkedRef(ref, inputRef, setInputElement);
  const [hasUserInput, setHasUserInput] = useState(false);
  const setFormValueRef = useRef<(value: string) => void>(null);
  const isPart = useIsPartOfField();
  const markSaved = useSaveBeforeSubmit(inputRef, hasUserInput && !isPart, () =>
    flushSync(saveTyping),
  );
  useOnDisabled(inputRef, open, () => closePicker(false));

  // The input handles Escape itself. For Escape in the picker, Ariakit asks
  // `hideOnEscape` first, and closes after it. So the Escape is only noted
  // there, and the close happens in `setOpen`.
  const popupEscape = usePopupEscape();
  const escapeRef = useRef(false);

  // The same popover as DatePicker. Ariakit places the picker below the
  // input, or above when there is more room, and closes it on Escape and on
  // clicks and focus outside. Not on a press: a finger that scrolls the
  // page starts with one.
  const popover = Ariakit.usePopoverStore({
    open,
    setOpen: (next) => {
      // The field opens the picker itself: there is no disclosure for
      // Ariakit to open it.
      /* v8 ignore next 3 -- Ariakit only closes the picker */
      if (next) {
        return;
      }
      popupEscape.onOpenChange(false);
      if (escapeRef.current) {
        escapeRef.current = false;
        cancelPicker();
        focusInput();
      } else {
        closePicker(true);
      }
    },
    placement: 'bottom-start',
  });
  useSafeLayoutEffect(() => {
    popover.setAnchorElement(inputElement);
  }, [popover, inputElement]);
  // In a portal, the picker is not inside a ThemeScope in the DOM.
  const portalRoot = usePortalRoot(popover);
  const themeScope = use(ThemeScopeContext);

  // Parse the constraints
  const minParsed = useMemo(() => parseTime(min ?? null), [min]);
  const maxParsed = useMemo(() => parseTime(max ?? null), [max]);

  // Parse the current value
  const parsedValue = useMemo(() => parseTime(value ?? null), [value]);

  // A step of 0, below 0 or NaN would never get to the next option, so it
  // counts as the default of one minute.
  const safeStep = Number.isFinite(step) && step > 0 ? step : 60;
  // The minute step, and the second step below one minute.
  const minuteStep = Math.max(1, Math.floor(safeStep / 60));
  const secondStep = safeStep < 60 ? Math.max(1, Math.floor(safeStep)) : 1;

  // Format the display value
  const formatter = useCallback(
    (time: Time | null) => {
      if (!time) {
        return '';
      }
      const { hours, minutes, seconds } = time;
      if (use12Hour) {
        return formatTime12(
          hours,
          minutes,
          showSeconds ? seconds : null,
          dayPeriods,
        );
      }
      return formatTime(hours, minutes, seconds, showSeconds);
    },
    [use12Hour, showSeconds, dayPeriods],
  );
  const formattedValue = useMemo(
    () => formatter(parsedValue),
    [formatter, parsedValue],
  );

  // A <fieldset> around the field can be disabled while the picker is
  // open. The picker is in a portal, outside the fieldset, so a choice
  // made then is ignored, and the picker is closed.
  const change = useCallback(
    (next: string | null) => {
      if (!isDisabledField(inputRef.current)) {
        if (!controlled) {
          setOwnValue(next);
        }
        // Before onChange, so a form that is read, checked or sent there has
        // the new time.
        inputRef.current!.value = formatter(parseTime(next));
        setFormValueRef.current?.(next ?? '');
        markSaved();
        try {
          onChange?.(next);
        } catch (error) {
          setOpen(false);
          throw error;
        }
      }
    },
    [controlled, onChange, markSaved, formatter],
  );

  // Track user text input state
  const [textValue, setTextValue] = useState(formattedValue);

  // Without `value`, a form reset goes back to `defaultValue`.
  const resetTime = controlled ? parsedValue : parseTime(defaultValue);
  const resetText = formatter(resetTime);
  // The same as `onChange` gives.
  const toFormTime = (time: Time | null) =>
    time ? formatTime(time.hours, time.minutes, time.seconds, showSeconds) : '';
  const resets = useFormReset(
    inputRef,
    () => {
      if (!controlled) {
        setOwnValue(defaultValue);
      }
      setHasUserInput(false);
      setTextValue(resetText);
      setOpen(false);
    },
    true,
    resetText,
  );

  // Track the previous value string to detect external changes
  const [prevValue, setPrevValue] = useState(value);

  // Selection state for the picker (temporary while picking). In 12-hour
  // mode the hour is 1-12 and the period says AM or PM.
  const [selectedHour, setSelectedHour] = useState<number>(() =>
    toPickerHour(parsedValue?.hours ?? 0, use12Hour),
  );
  const [selectedMinute, setSelectedMinute] = useState<number>(
    parsedValue?.minutes ?? 0,
  );
  const [selectedSecond, setSelectedSecond] = useState<number>(
    parsedValue?.seconds ?? 0,
  );
  const [selectedPeriod, setSelectedPeriod] = useState<DayPeriod>(
    parsedValue && parsedValue.hours >= 12 ? 'PM' : 'AM',
  );

  // Keep the picked hour when the format changes, for example with a new
  // locale. This runs before the value sync below, so a new value in the
  // same render wins.
  const [prevUse12Hour, setPrevUse12Hour] = useState(use12Hour);
  if (use12Hour !== prevUse12Hour) {
    setPrevUse12Hour(use12Hour);
    const hours = prevUse12Hour
      ? to24Hour(selectedHour, selectedPeriod)
      : selectedHour;
    setSelectedHour(toPickerHour(hours, use12Hour));
    setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
  }

  // Sync selection state when value changes externally (in render, not effect)
  if (value !== prevValue) {
    setPrevValue(value);
    setHasUserInput(false);
    setTextValue(formattedValue);
    if (parsedValue) {
      setSelectedHour(toPickerHour(parsedValue.hours, use12Hour));
      setSelectedMinute(parsedValue.minutes);
      setSelectedSecond(parsedValue.seconds);
      setSelectedPeriod(parsedValue.hours >= 12 ? 'PM' : 'AM');
    }
  }

  const handleTyping = (text: string) => {
    // Text that is changed back is not typed text. Reading it would lose what
    // it does not show, like the seconds.
    setHasUserInput(text !== formattedValue);
    setTextValue(text);
  };
  useTextBeforeHydration(inputRef, formattedValue, handleTyping, () =>
    saveTyping(),
  );

  // Move focus to the input without opening the picker again. When focus is
  // already there, no focus event comes to clear the flag.
  const focusInput = useCallback(() => {
    if (getActiveElement(inputRef.current) !== inputRef.current) {
      skipOpenOnFocusRef.current = true;
      inputRef.current?.focus();
    }
  }, []);

  // Set when the last press in the picker was a touch or a pen. Focus in the
  // input would then open the on-screen keyboard.
  const touchInPickerRef = useRef(false);
  // Set when the last press in the picker was a pointer, also a mouse. The
  // picker then does not scroll to the focused time by itself, as the times
  // would move away from under the pointer.
  const pointerInPickerRef = useRef(false);

  // Close the picker after a choice, and give focus back to the input, so
  // keyboard and screen reader users keep their place in the form.
  const closeAndFocusInput = useCallback(() => {
    setOpen(false);
    if (!touchInPickerRef.current) {
      focusInput();
    }
  }, [focusInput]);

  const finishChoice = useCallback(
    (next: string | null) => {
      setHasUserInput(false);
      try {
        change(next);
      } finally {
        closeAndFocusInput();
      }
    },
    [change, closeAndFocusInput],
  );

  // A disabled or read-only field can not be changed, so the picker does
  // not open, and closes when the field turns disabled or read-only.
  const fieldLocked = !!(inputProps.disabled || inputProps.readOnly);
  if (fieldLocked && open) {
    setOpen(false);
  }
  if (fieldLocked && hasUserInput) {
    setHasUserInput(false);
  }

  const openPicker = (moveFocus: boolean) => {
    if (fieldLocked || isDisabledField(inputRef.current)) {
      return;
    }
    setFocusColumnsOnOpen(moveFocus);
    // Also when it is open: a press in the picker is over when the user is
    // back in the field.
    touchInPickerRef.current = false;
    pointerInPickerRef.current = false;
    if (open) {
      return;
    }
    // Start from the value each time the picker opens. A choice that was
    // not saved with OK is thrown away when the picker closes. Without a
    // value, or with one outside min and max, start at the nearest time
    // that can be picked, so not every option is disabled.
    const start = fitInBounds(
      parsedValue ?? { hours: 0, minutes: 0, seconds: 0 },
    );
    setSelectedHour(toPickerHour(start.hours, use12Hour));
    setSelectedMinute(start.minutes);
    setSelectedSecond(start.seconds);
    setSelectedPeriod(start.hours >= 12 ? 'PM' : 'AM');
    setOpen(true);
  };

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
    const options: number[] = [];

    for (let s = 0; s < 60; s += secondStep) {
      options.push(s);
    }
    return options;
  }, [showSeconds, secondStep]);
  // Without the seconds column, a picked time is at :00.
  const pickableSeconds = useMemo(
    () => (showSeconds ? secondOptions : [0]),
    [showSeconds, secondOptions],
  );
  const hasAllowedTime = useMemo(
    () =>
      nearestTimeInBounds(
        { hours: 0, minutes: 0, seconds: 0 },
        minuteOptions,
        pickableSeconds,
        minParsed,
        maxParsed,
      ) !== null,
    [minuteOptions, pickableSeconds, minParsed, maxParsed],
  );

  // The time itself when it is inside min and max, or else the nearest time
  // that can be picked. Kept as it is when no time is allowed.
  const fitInBounds = (time: Time): Time =>
    isTimeInBounds(asPicked(time, showSeconds), minParsed, maxParsed)
      ? time
      : (nearestTimeInBounds(
          time,
          minuteOptions,
          pickableSeconds,
          minParsed,
          maxParsed,
        ) ?? time);

  // A minute can be picked when one of its pickable seconds is in bounds.
  const isMinuteInBounds = (hours: number, minutes: number) =>
    pickableSeconds.some((seconds) =>
      isTimeInBounds({ hours, minutes, seconds }, minParsed, maxParsed),
    );

  // Convert 12-hour selection to 24-hour for validation/output
  const getActualHour = useCallback(
    (hour: number, period: DayPeriod): number => {
      return use12Hour ? to24Hour(hour, period) : hour;
    },
    [use12Hour],
  );

  // Check if a time option is disabled
  const isHourDisabled = (hour: number): boolean => {
    const actualHour = getActualHour(hour, selectedPeriod);
    return !minuteOptions.some((minute) =>
      isMinuteInBounds(actualHour, minute),
    );
  };

  const isMinuteDisabled = (minute: number): boolean =>
    !isMinuteInBounds(getActualHour(selectedHour, selectedPeriod), minute);

  const isSecondDisabled = (second: number): boolean =>
    !isTimeInBounds(
      {
        hours: getActualHour(selectedHour, selectedPeriod),
        minutes: selectedMinute,
        seconds: second,
      },
      minParsed,
      maxParsed,
    );

  const isPeriodDisabled = (period: DayPeriod): boolean =>
    // Check if any hour/minute combination is valid for this period
    !hourOptions.some((hour) => {
      const actualHour = getActualHour(hour, period);
      return minuteOptions.some((minute) =>
        isMinuteInBounds(actualHour, minute),
      );
    });

  // A new hour, minute or period can put the picked time outside min or
  // max. It then moves to the nearest allowed time, so OK and Enter still
  // work.
  const selectTime = (hour: number, minutes: number, period: DayPeriod) => {
    const time = fitInBounds({
      hours: getActualHour(hour, period),
      minutes,
      seconds: selectedSecond,
    });
    setSelectedHour(toPickerHour(time.hours, use12Hour));
    setSelectedPeriod(time.hours >= 12 ? 'PM' : 'AM');
    setSelectedMinute(time.minutes);
    setSelectedSecond(time.seconds);
  };

  const selectHour = (hour: number) =>
    selectTime(hour, selectedMinute, selectedPeriod);

  const selectMinute = (minute: number) =>
    selectTime(selectedHour, minute, selectedPeriod);

  const selectPeriod = (period: DayPeriod) =>
    selectTime(selectedHour, selectedMinute, period);

  // Commit the current selection
  const commitSelection = useCallback(() => {
    const actualHour = getActualHour(selectedHour, selectedPeriod);
    if (
      !isTimeInBounds(
        asPicked(
          {
            hours: actualHour,
            minutes: selectedMinute,
            seconds: selectedSecond,
          },
          showSeconds,
        ),
        minParsed,
        maxParsed,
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
    finishChoice(timeString);
  }, [
    getActualHour,
    selectedHour,
    selectedPeriod,
    selectedMinute,
    selectedSecond,
    showSeconds,
    minParsed,
    maxParsed,
    finishChoice,
  ]);

  // Set to current time
  const setToNow = () => {
    const now = new Date();
    // Rounded down to the step. Outside min or max, the nearest allowed
    // time is used.
    const candidate = fitInBounds(
      asPicked(
        {
          hours: now.getHours(),
          minutes: Math.floor(now.getMinutes() / minuteStep) * minuteStep,
          seconds: Math.floor(now.getSeconds() / secondStep) * secondStep,
        },
        showSeconds,
      ),
    );
    if (
      !isTimeInBounds(asPicked(candidate, showSeconds), minParsed, maxParsed)
    ) {
      return;
    }
    const { hours, minutes, seconds } = candidate;

    setSelectedHour(toPickerHour(hours, use12Hour));
    setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    setSelectedMinute(minutes);
    setSelectedSecond(seconds);

    const timeString = formatTime(hours, minutes, seconds, showSeconds);
    finishChoice(timeString);
  };

  // Clear the value
  const clearValue = useCallback(() => {
    // The value can already be null: emptying the field and clicking Clear
    // clears it on blur, before the click.
    if (value === null) {
      setHasUserInput(false);
      closeAndFocusInput();
      return;
    }
    finishChoice(null);
  }, [value, finishChoice, closeAndFocusInput]);

  const deferBlur = useDeferBlurOnReset(
    resets,
    inputRef,
    hasUserInput ? textValue : null,
    () => commitFromText(),
    () => discardTyping(),
  );

  // Parse and commit from text input
  const commitFromText = () => {
    if (deferBlur()) {
      return;
    }
    // An empty field clears the value. Text that is not a time is different:
    // it is thrown away below.
    if (textValue.trim() === '') {
      setHasUserInput(false);
      change(null);
      return;
    }

    const parsed = parseTypedTime(textValue, dayPeriods);
    if (!parsed) {
      // Invalid input - reset to previous value
      setHasUserInput(false);
      setTextValue(formattedValue);
      return;
    }

    // Check bounds
    if (!isTimeInBounds(asPicked(parsed, showSeconds), minParsed, maxParsed)) {
      // Out of bounds - reset to previous value
      setHasUserInput(false);
      setTextValue(formattedValue);
      return;
    }

    // A time that is not one of the steps moves to the nearest step inside
    // min and max, so the picker can show it as picked.
    const { hours, minutes, seconds } =
      nearestTimeInBounds(
        asPicked(parsed, showSeconds),
        minuteOptions,
        showSeconds ? secondOptions : [0],
        minParsed,
        maxParsed,
      ) ?? parsed;

    // Commit the valid time
    const timeString = formatTime(hours, minutes, seconds, showSeconds);
    setHasUserInput(false);
    change(timeString);

    // Update selection state
    setSelectedHour(toPickerHour(hours, use12Hour));
    setSelectedPeriod(hours >= 12 ? 'PM' : 'AM');
    setSelectedMinute(minutes);
    setSelectedSecond(seconds);
  };

  const discardTyping = () => {
    setHasUserInput(false);
    setTextValue(formattedValue);
  };

  // Escape closes the picker and throws away typed text.
  const cancelPicker = () => {
    saveOnCloseRef.current = false;
    discardTyping();
    setOpen(false);
  };

  // A close that is not a choice or Escape. Text typed before focus moved
  // into the picker is saved, or thrown away when the field is disabled, so
  // the field never shows a time the app did not get.
  const closePicker = (save: boolean) => {
    const isPending = saveOnCloseRef.current && hasUserInput;
    saveOnCloseRef.current = false;
    try {
      if (isPending && save) {
        commitFromText();
      } else if (isPending) {
        discardTyping();
      }
    } finally {
      // Also when the app's onChange throws.
      setOpen(false);
    }
  };

  const saveTyping = () => {
    saveOnCloseRef.current = false;
    if (hasUserInput) {
      commitFromText();
    }
  };

  const isClearPress = useTypedText(hasUserInput, {
    save: saveTyping,
    drop: cancelPicker,
  });

  // Tab out of the picker goes back to the field, so the next Tab goes to
  // the next one.
  const leavePicker = () => {
    try {
      closePicker(true);
    } finally {
      focusInput();
    }
  };

  // A view on top, in a MobileNavigationStack, closes the picker. In an
  // effect, as it can save typed text. OverlayPortal hides it until then.
  const closeWhenCovered = useEffectEvent(() => closePicker(true));
  const isCovered = use(ViewActiveContext) === false;
  useEffect(() => {
    if (isCovered && open) {
      closeWhenCovered();
    }
  }, [isCovered, open]);

  // A press that no blur came after, like a finger that scrolled the times,
  // ends when the picker closes. Else the next blur would not save the text
  // typed after that. React runs this before the browser moves focus, so it
  // is also in time for Tab.
  useSafeLayoutEffect(() => {
    if (!open) {
      pressInPopoverRef.current = false;
    }
  }, [open]);

  // Scroll selected options into view when popover opens
  const hourListRef = useRef<HTMLDivElement | null>(null);
  const minuteListRef = useRef<HTMLDivElement | null>(null);
  const secondListRef = useRef<HTMLDivElement | null>(null);
  const periodListRef = useRef<HTMLDivElement | null>(null);

  // Column type for keyboard navigation
  type FocusedColumn = 'hours' | 'minutes' | 'seconds' | 'period';

  // Get the list of columns in order for Tab navigation
  const getColumnOrder = useCallback((): FocusedColumn[] => {
    const columns: FocusedColumn[] = ['hours', 'minutes'];
    if (showSeconds) {
      columns.push('seconds');
    }
    if (use12Hour) {
      columns.push('period');
    }
    return columns;
  }, [showSeconds, use12Hour]);

  // Focus the selected item in the current column. Pass `newValue` right
  // after changing the selection, as the state in this closure is still the
  // old one. `focus` replaces how the item gets focus.
  const focusCurrentColumn = useCallback(
    (
      column: FocusedColumn,
      newValue?: number | string,
      focus: (option: HTMLElement) => void = focusAndReveal,
    ) => {
      let listRef: HTMLDivElement | null = null;
      let selectedValue: number | string;

      switch (column) {
        case 'hours':
          listRef = hourListRef.current;
          selectedValue = selectedHour;
          break;
        case 'minutes':
          listRef = minuteListRef.current;
          selectedValue = selectedMinute;
          break;
        case 'seconds':
          listRef = secondListRef.current;
          selectedValue = selectedSecond;
          break;
        case 'period':
          listRef = periodListRef.current;
          selectedValue = selectedPeriod;
          break;
      }

      if (!listRef) {
        return;
      }
      if (newValue !== undefined) {
        selectedValue = newValue;
      }

      const selectedButton = listRef.querySelector(
        `[data-value="${selectedValue}"]`,
      ) as HTMLButtonElement | null;
      if (selectedButton && !selectedButton.disabled) {
        focus(selectedButton);
      } else {
        // Focus first non-disabled button if selected is disabled
        const firstEnabled = listRef.querySelector(
          'button:not([disabled])',
        ) as HTMLButtonElement | null;
        if (firstEnabled) {
          focus(firstEnabled);
        }
      }
    },
    [selectedHour, selectedMinute, selectedSecond, selectedPeriod],
  );

  // Scroll the selected values into view once each time the picker opens. It
  // must not run again when the selection changes, as that would move focus
  // away from the column the user is in.
  const hasScrolledOnOpenRef = useRef(false);
  useEffect(() => {
    if (!open) {
      hasScrolledOnOpenRef.current = false;
      return;
    }
    if (hasScrolledOnOpenRef.current) {
      return;
    }

    // Small delay to ensure the popover is rendered
    const timeout = setTimeout(() => {
      hasScrolledOnOpenRef.current = true;
      const scrollToSelected = (
        listRef: HTMLDivElement | null,
        selectedValue: number | string,
      ) => {
        /* v8 ignore next -- the timeout is cleared when the picker closes */
        if (!listRef) {
          return;
        }
        const selectedButton = listRef.querySelector(
          `[data-value="${selectedValue}"]`,
        ) as HTMLElement | null;
        if (selectedButton) {
          // Only the list. `scrollIntoView` also scrolls the page.
          const list = listRef.getBoundingClientRect();
          const option = selectedButton.getBoundingClientRect();
          listRef.scrollTop +=
            option.top + option.height / 2 - (list.top + list.height / 2);
        }
      };

      scrollToSelected(hourListRef.current, selectedHour);
      scrollToSelected(minuteListRef.current, selectedMinute);
      if (showSeconds) {
        scrollToSelected(secondListRef.current, selectedSecond);
      }
      if (use12Hour) {
        scrollToSelected(periodListRef.current, selectedPeriod);
      }
    }, 0);

    return () => clearTimeout(timeout);
  }, [
    open,
    selectedHour,
    selectedMinute,
    selectedSecond,
    selectedPeriod,
    showSeconds,
    use12Hour,
  ]);

  // Focus the hours column (or Clear when no time is allowed) when the picker
  // was opened with the button or the keyboard.
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open || !focusColumnsOnOpen) {
      return;
    }
    const timeout = setTimeout(() => {
      setFocusColumnsOnOpen(false);
      if (hasAllowedTime) {
        focusCurrentColumn('hours', undefined, (option) =>
          focusInPopup(option, popoverRef.current),
        );
      } else if (clearButtonRef.current) {
        focusInPopup(clearButtonRef.current, popoverRef.current);
      }
    }, 0);
    return () => clearTimeout(timeout);
  }, [open, focusColumnsOnOpen, focusCurrentColumn, hasAllowedTime]);

  // Handle keyboard navigation within the popover
  const handleColumnKeyDown = useCallback(
    <Value extends number | string>(
      event: KeyboardEvent<HTMLButtonElement>,
      column: FocusedColumn,
      currentValue: Value,
      options: Value[],
      setValue: (value: Value) => void,
      isDisabled?: (value: Value) => boolean,
    ) => {
      const currentIndex = options.indexOf(currentValue);

      switch (event.key) {
        case 'ArrowUp': {
          event.preventDefault();
          // Find previous non-disabled option
          for (let i = currentIndex - 1; i >= 0; i--) {
            if (!isDisabled || !isDisabled(options[i])) {
              setValue(options[i]);
              setTimeout(() => focusCurrentColumn(column, options[i]), 0);
              return;
            }
          }
          break;
        }
        case 'ArrowDown': {
          event.preventDefault();
          // Find next non-disabled option
          for (let i = currentIndex + 1; i < options.length; i++) {
            if (!isDisabled || !isDisabled(options[i])) {
              setValue(options[i]);
              setTimeout(() => focusCurrentColumn(column, options[i]), 0);
              return;
            }
          }
          break;
        }
        case 'ArrowLeft':
        case 'ArrowRight': {
          event.preventDefault();
          const columns = getColumnOrder();
          const colIndex = columns.indexOf(column);
          const nextColIndex =
            event.key === 'ArrowLeft'
              ? Math.max(0, colIndex - 1)
              : Math.min(columns.length - 1, colIndex + 1);
          const nextColumn = columns[nextColIndex];
          setTimeout(() => focusCurrentColumn(nextColumn), 0);
          break;
        }
        case 'Tab': {
          const columns = getColumnOrder();
          const colIndex = columns.indexOf(column);
          if (event.shiftKey) {
            event.preventDefault();
            if (colIndex > 0) {
              const prevColumn = columns[colIndex - 1];
              setTimeout(() => focusCurrentColumn(prevColumn), 0);
            } else {
              // The picker is at the end of the page, so the browser would
              // move focus away from the field. Go back to the input.
              inputRef.current?.focus();
            }
          } else {
            if (colIndex < columns.length - 1) {
              event.preventDefault();
              const nextColumn = columns[colIndex + 1];
              setTimeout(() => focusCurrentColumn(nextColumn), 0);
            }
            // else let Tab go to buttons
          }
          break;
        }
        case 'Enter':
        case ' ': {
          event.preventDefault();
          commitSelection();
          break;
        }
        case 'Home': {
          event.preventDefault();
          // Go to first non-disabled option
          for (let i = 0; i < options.length; i++) {
            if (!isDisabled || !isDisabled(options[i])) {
              setValue(options[i]);
              setTimeout(() => focusCurrentColumn(column, options[i]), 0);
              return;
            }
          }
          break;
        }
        case 'End': {
          event.preventDefault();
          // Go to last non-disabled option
          for (let i = options.length - 1; i >= 0; i--) {
            if (!isDisabled || !isDisabled(options[i])) {
              setValue(options[i]);
              setTimeout(() => focusCurrentColumn(column, options[i]), 0);
              return;
            }
          }
          break;
        }
      }
    },
    [getColumnOrder, focusCurrentColumn, commitSelection],
  );

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The user's handler runs first, and it or a parent can stop what the
    // keys do here.
    onKeyDown?.(event);
    if (event.defaultPrevented || isComposingKey(event.nativeEvent)) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openPicker(true);
    }
    // Enter saves the typed time or opens the picker. It must not also
    // submit the form. A read-only field has nothing to do, so the form is
    // sent as usual.
    if (event.key === 'Enter' && !fieldLocked) {
      event.preventDefault();
      if (hasUserInput) {
        commitFromText();
      } else {
        openPicker(true);
      }
    }
    if (event.key === 'Escape') {
      if (open || hasUserInput) {
        // Preventing the default tells a Modal or other dialog around the
        // picker to stay open when Escape closes the picker or throws away
        // typed text.
        event.preventDefault();
      }
      cancelPicker();
    }
    // Tab goes on to the next field, not into the picker. The picker is at
    // the end of the page, so the browser would go there when the field is
    // the last one. React removes it before the browser moves focus.
    if (event.key === 'Tab' && !event.shiftKey) {
      setOpen(false);
    }
  };

  const renderPopover = () => {
    if (!open) {
      return null;
    }

    // Tab and Shift+Tab stop at one option in each column: the selected
    // one, or the first allowed one when the selected one is disabled or
    // not one of the steps.
    const tabStop = <T,>(
      options: T[],
      selected: T,
      isDisabled: (option: T) => boolean,
    ) =>
      options.includes(selected) && !isDisabled(selected)
        ? selected
        : options.find((option) => !isDisabled(option));
    const hourTabStop = tabStop(hourOptions, selectedHour, isHourDisabled);
    const minuteTabStop = tabStop(
      minuteOptions,
      selectedMinute,
      isMinuteDisabled,
    );
    const secondTabStop = tabStop(
      secondOptions,
      selectedSecond,
      isSecondDisabled,
    );
    const periodTabStop = tabStop<DayPeriod>(
      ['AM', 'PM'],
      selectedPeriod,
      isPeriodDisabled,
    );

    return (
      // Portaled, so a parent with overflow hidden does not cut it off.
      // Inside a Modal or a <dialog> it goes into it (see usePortalRoot).
      <OverlayPortal value={portalRoot.root}>
        <Ariakit.Popover
          ref={popoverRef}
          id={`${labelId}-popup`}
          store={popover}
          className={styles.popover}
          aria-label={t('timePicker.label')}
          portal={portalRoot.portal}
          fixed={portalRoot.fixed}
          lang={portalRoot.lang}
          // Tab from the input goes to the next field, not into the picker.
          preserveTabOrder={false}
          // Focus is moved by hand: into the columns only when the picker was
          // opened with the button or the keyboard, and back to the input
          // after a choice.
          autoFocusOnShow={false}
          autoFocusOnHide={false}
          gutter={4}
          overflowPadding={4}
          // The picker can get shorter while it follows the field, and hide
          // the time that has focus. Show it again.
          updatePosition={async ({ updatePosition }) => {
            await updatePosition();
            if (!pointerInPickerRef.current) {
              revealFocusInPopup(popoverRef.current);
            }
          }}
          hideOnEscape={(event: globalThis.KeyboardEvent) => {
            if (!popupEscape.hideOnEscape(event)) {
              return false;
            }
            escapeRef.current = true;
            // Only for this key press.
            setTimeout(() => {
              escapeRef.current = false;
            });
            return true;
          }}
          // The input and its button are outside the popover, but clicks and
          // focus there must not close it.
          hideOnInteractOutside={(event) =>
            !containerRef.current?.contains(event.target as Node) &&
            !isClearPress(event)
          }
          onPointerDown={(event) => {
            // Only a press while the field has focus is followed by its blur.
            // Otherwise the flag stays set and skips a later commit.
            pressInPopoverRef.current =
              getActiveElement(inputRef.current) === inputRef.current;
            touchInPickerRef.current = event.pointerType !== 'mouse';
            pointerInPickerRef.current = true;
          }}
          // The browser took the finger to scroll, so no blur comes.
          onPointerCancel={() => {
            pressInPopoverRef.current = false;
          }}
          // Capture, so it is set before a column or button handles the key.
          onKeyDownCapture={() => {
            touchInPickerRef.current = false;
            pointerInPickerRef.current = false;
          }}
        >
          {/* The theme goes on the box with the background and the round
            corners. The wrapper keeps the page's z-index. */}
          <div
            className={cx(styles.popoverInner, themeScope?.className)}
            style={themeScope?.style}
          >
            <div className={styles.timeColumns}>
              {/* Hours Column */}
              <div className={styles.timeColumn}>
                <div className={styles.columnLabel} id={`${labelId}-hours`}>
                  {t(use12Hour ? 'timePicker.hour' : 'timePicker.hours')}
                </div>
                <div
                  ref={hourListRef}
                  className={styles.timeList}
                  role="listbox"
                  aria-labelledby={`${labelId}-hours`}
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
                        tabIndex={hour === hourTabStop ? 0 : -1}
                        onClick={() => selectHour(hour)}
                        onKeyDown={(e) =>
                          handleColumnKeyDown(
                            e,
                            'hours',
                            hour,
                            hourOptions,
                            selectHour,
                            isHourDisabled,
                          )
                        }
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
                <div className={styles.columnLabel} id={`${labelId}-minutes`}>
                  {t('timePicker.minutes')}
                </div>
                <div
                  ref={minuteListRef}
                  className={styles.timeList}
                  role="listbox"
                  aria-labelledby={`${labelId}-minutes`}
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
                        tabIndex={minute === minuteTabStop ? 0 : -1}
                        onClick={() => selectMinute(minute)}
                        onKeyDown={(e) =>
                          handleColumnKeyDown(
                            e,
                            'minutes',
                            minute,
                            minuteOptions,
                            selectMinute,
                            isMinuteDisabled,
                          )
                        }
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
                    <div
                      className={styles.columnLabel}
                      id={`${labelId}-seconds`}
                    >
                      {t('timePicker.seconds')}
                    </div>
                    <div
                      ref={secondListRef}
                      className={styles.timeList}
                      role="listbox"
                      aria-labelledby={`${labelId}-seconds`}
                    >
                      {secondOptions.map((second) => {
                        const disabled = isSecondDisabled(second);
                        const selected = second === selectedSecond;
                        return (
                          <button
                            key={second}
                            type="button"
                            role="option"
                            className={styles.timeOption}
                            data-value={second}
                            data-selected={selected || undefined}
                            data-disabled={disabled || undefined}
                            aria-selected={selected}
                            disabled={disabled}
                            tabIndex={second === secondTabStop ? 0 : -1}
                            onClick={() => setSelectedSecond(second)}
                            onKeyDown={(e) =>
                              handleColumnKeyDown(
                                e,
                                'seconds',
                                second,
                                secondOptions,
                                setSelectedSecond,
                                isSecondDisabled,
                              )
                            }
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
                    <div
                      className={styles.columnLabel}
                      id={`${labelId}-period`}
                    >
                      <span aria-hidden="true">&nbsp;</span>
                      <span className={styles.visuallyHidden}>
                        {t('timePicker.period')}
                      </span>
                    </div>
                    <div
                      ref={periodListRef}
                      className={styles.timeList}
                      role="listbox"
                      aria-labelledby={`${labelId}-period`}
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
                            data-value={period}
                            data-selected={selected || undefined}
                            data-disabled={disabled || undefined}
                            aria-selected={selected}
                            disabled={disabled}
                            tabIndex={period === periodTabStop ? 0 : -1}
                            onClick={() => selectPeriod(period)}
                            onKeyDown={(e) =>
                              handleColumnKeyDown(
                                e,
                                'period',
                                period,
                                ['AM', 'PM'],
                                selectPeriod,
                                isPeriodDisabled,
                              )
                            }
                          >
                            {dayPeriods.names[period]}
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
                ref={clearButtonRef}
                type="button"
                className={cx(styles.clearButton, styles.actionButton)}
                onClick={clearValue}
                onKeyDown={
                  !hasAllowedTime
                    ? (event) => {
                        // When no time is allowed, Clear is the only enabled
                        // button in the portaled picker. Tab and Shift+Tab close
                        // it and return focus to the input, so the next Tab
                        // reaches the next field, not the end of the page.
                        if (event.key === 'Tab') {
                          event.preventDefault();
                          leavePicker();
                        }
                      }
                    : undefined
                }
              >
                {t('timePicker.clear')}
              </button>
              <button
                type="button"
                className={cx(styles.nowButton, styles.actionButton)}
                disabled={!hasAllowedTime}
                onClick={setToNow}
              >
                {t('timePicker.now')}
              </button>
              <Button
                type="button"
                size="s"
                className={styles.actionButton}
                disabled={!hasAllowedTime}
                onClick={commitSelection}
                onKeyDown={(event) => {
                  // OK is the last thing in the picker, which is at the end of
                  // the page. Tab would leave the page, so close the picker and
                  // go back to the input. The next Tab goes to the next field.
                  if (event.key === 'Tab' && !event.shiftKey) {
                    event.preventDefault();
                    leavePicker();
                  }
                }}
              >
                {t('timePicker.ok')}
              </Button>
            </div>
          </div>
        </Ariakit.Popover>
      </OverlayPortal>
    );
  };

  return (
    <div
      className={cx(styles.root, className)}
      style={{ maxWidth: size, ...style }}
      ref={containerRef}
    >
      <Input
        {...inputProps}
        ref={mergedRef}
        type="text"
        // Tells screen readers that the field opens a picker, and whether
        // it is open. A text field can not have aria-expanded, so it is a
        // combobox with a dialog popup, like in the WAI-ARIA combobox
        // pattern.
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${labelId}-popup` : undefined}
        value={
          isResetting(resets)
            ? resetText
            : hasUserInput
              ? textValue
              : formattedValue
        }
        onChange={(event) => handleTyping(event.currentTarget.value)}
        onBlur={(event) => {
          const inPopover =
            pressInPopoverRef.current ||
            popoverRef.current?.contains(event.relatedTarget as Node | null);
          pressInPopoverRef.current = false;
          if (inPopover) {
            // Saved when the picker closes, unless a time is picked.
            saveOnCloseRef.current = true;
          } else if (hasUserInput) {
            commitFromText();
          }
          // Still the active element, so the user went to another tab or app.
          // The browser gives focus back on return, and a closed picker
          // stays closed then.
          if (
            !open &&
            getActiveElement(inputRef.current) === inputRef.current
          ) {
            skipOpenOnFocusRef.current = true;
          }
          onBlur?.(event);
        }}
        onFocus={(event) => {
          saveOnCloseRef.current = false;
          if (skipOpenOnFocusRef.current) {
            skipOpenOnFocusRef.current = false;
            onFocus?.(event);
            return;
          }
          openPicker(false);
          onFocus?.(event);
        }}
        onClick={(event) => {
          onClick?.(event);
          if (!open && !event.defaultPrevented) {
            openPicker(false);
          }
        }}
        onKeyDown={handleInputKeyDown}
        endAdornment={
          <Button
            tabIndex={-1}
            disabled={fieldLocked}
            aria-label={t('timePicker.choose')}
            variant="text"
            className={styles.toggleButton}
            style={{ fontSize: 24, lineHeight: 1, padding: 0 }}
            onClick={() => (open ? closePicker(true) : openPicker(true))}
          >
            <IoMdTime />
          </Button>
        }
        inputClassName={cx(inputClassName)}
      />
      {name && (
        <FormValue
          name={name}
          form={inputProps.form}
          disabled={inputProps.disabled}
          value={toFormTime(parsedValue)}
          resetValue={toFormTime(resetTime)}
          ref={setFormValueRef}
        />
      )}

      {renderPopover()}
    </div>
  );
}

/**
 * Custom time picker with a dropdown for selecting hours and minutes.
 *
 * The picker displays scrollable columns for hours and minutes (and optionally
 * seconds). It supports min/max constraints, step intervals, and both 12-hour
 * and 24-hour formats.
 *
 * The words in it follow its own `locale` too, like the dates.
 */
export function TimePicker(props: TimePickerProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <TimePickerContent {...props} controlled={isControlled(props)} />
    </LocaleTexts>
  );
}
