import styles from './DateRangePicker.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { startOfDay } from 'date-fns';
import {
  type ComponentProps,
  type KeyboardEvent,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { IoIosCalendar, IoIosClose } from 'react-icons/io';

import { getActiveElement } from './activeElement';
import { Button } from './Button';
import {
  type CalendarProps,
  type DateRange,
  DateRangeCalendar,
} from './Calendar';
import { CalendarPopupContext } from './calendarPopupContext';
import {
  formatShortDate,
  localeCode,
  parseShortDateRange,
  toFormDate,
  validDate,
} from './dateLocale';
import { FormValue } from './FormValue';
import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { isPopupEdge } from './isPopupEdge';
import { LocaleTexts } from './LocaleTexts';
import { OverlayPortal } from './OverlayPortal';
import { revealFocusInPopup } from './revealInPopup';
import { ThemeScopeContext } from './themeScopeContext';
import { isDisabledField, useOnDisabled } from './useDisabledField';
import { isResetting, useDeferBlurOnReset, useFormReset } from './useFormReset';
import { useLocaleProp } from './useLocaleProp';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSaveBeforeSubmit } from './useSaveBeforeSubmit';
import { useText } from './useText';
import { useTextBeforeHydration } from './useTextBeforeHydration';
import { cx, useForkedRef } from './utils';

export interface DateRangePickerProps
  extends
    // No `name`: each date has a name of its own.
    Omit<
      ComponentProps<typeof Input>,
      'type' | 'value' | 'defaultValue' | 'onChange' | 'name'
    >,
    Pick<
      CalendarProps,
      'minDate' | 'maxDate' | 'isDateDisabled' | 'locale' | 'weekStartsOn'
    > {
  /** The range. With `value`, the field is controlled. */
  value?: DateRange | null;
  /** The first range of a field that keeps its own value. */
  defaultValue?: DateRange | null;
  /**
   * Called with a whole range, both `start` and `end`, or `null` when the
   * field is emptied or cleared.
   */
  onChange?: (value: DateRange | null) => void;
  /**
   * Custom formatter for the input value. Defaults to the two dates as the
   * locale writes them, like `1.10.2026 – 5.10.2026` for `nb-NO`.
   */
  formatRange?: (value: DateRange | null) => string;
  /**
   * Custom parser for the input value. The default reads two dates in the
   * locale's format with any separator, and ISO dates. One date is a range
   * of one day.
   */
  parseInput?: (value: string) => DateRange | null;
  /** Show a button in the field that clears the range. */
  clearable?: boolean;
  /**
   * The name of the start date in a form. It sends the date like
   * `2026-10-20` in every locale, and not the text in the field.
   */
  startName?: string;
  /** The name of the end date in a form, in the same format as the start. */
  endName?: string;
}

// The range without Invalid Dates, or `null` when it has no dates.
function validRange(range: DateRange | null | undefined): DateRange | null {
  const start = validDate(range?.start);
  const end = validDate(range?.end);
  return start || end ? { start, end } : null;
}

function DateRangePickerContent({
  value: valueProp,
  defaultValue,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn,
  formatRange,
  parseInput,
  clearable,
  startName,
  endName,
  ref,
  onFocus,
  onBlur,
  onClick,
  onKeyDown,
  // On the outer element, so they place the whole picker, like in a flex
  // row.
  className,
  style,
  size,
  ...props
}: DateRangePickerProps) {
  const t = useText();
  // Not in the props type, but JavaScript, or a wrapper that spreads its
  // props, can still pass it. It would send the text in the field.
  const { name: _name, ...inputProps } = props as typeof props & {
    name?: string;
  };
  // `null` is a controlled empty field. Only a missing `value` lets the
  // field keep its own.
  const controlled = valueProp !== undefined;
  const [ownValue, setOwnValue] = useState(() => validRange(defaultValue));
  // By time, so a new object with the same days, like from
  // `value={{ start, end }}` in each render, is the same value.
  const startTime = validDate(valueProp?.start)?.getTime();
  const endTime = validDate(valueProp?.end)?.getTime();
  const controlledValue = useMemo(
    () =>
      validRange({
        start: startTime === undefined ? null : new Date(startTime),
        end: endTime === undefined ? null : new Date(endTime),
      }),
    [startTime, endTime],
  );
  const value = controlled ? controlledValue : ownValue;
  const [open, setOpen] = useState(false);
  // The start day picked in the calendar, while it waits for the end. It
  // is thrown away when the calendar closes before the end is picked, so
  // the field keeps the range it had.
  const [draft, setDraft] = useState<DateRange | null>(null);
  const popupId = useId();
  // Focus moves into the calendar only when it is opened on purpose, with the
  // button or the keyboard. When the input is clicked or focused, focus stays
  // in the input so the user can type dates.
  const [focusCalendar, setFocusCalendar] = useState(false);
  // Set when the last press in the calendar was a touch or a pen. Focus in
  // the input would then open the on-screen keyboard, so it is left alone.
  const touchInCalendarRef = useRef(false);
  // Set when the last press in the calendar was a pointer, also a mouse.
  // Focus from a press does not scroll the popup: the day would move away
  // from under the pointer before it is let go, and the click would miss.
  const pointerInCalendarRef = useRef(false);
  const locked = !!(inputProps.disabled || inputProps.readOnly);
  const openPicker = (moveFocus: boolean) => {
    if (isLocked()) {
      return;
    }
    touchInCalendarRef.current = false;
    pointerInCalendarRef.current = false;
    setFocusCalendar(moveFocus);
    setDraft(null);
    setOpen(true);
  };
  const locale = useLocaleProp(localeProp);
  const code = localeCode(locale);
  const formatter = useMemo(() => {
    if (formatRange) {
      return formatRange;
    }
    return (range: DateRange | null) => {
      const start = validDate(range?.start);
      const end = validDate(range?.end);
      if (!start && !end) {
        return '';
      }
      const write = (date: Date | null) =>
        date ? formatShortDate(date, code) : '';
      return `${write(start)} – ${write(end)}`.trim();
    };
  }, [formatRange, code]);
  // Written again in each render. The day of a date is another one when the
  // machine gets a new time zone.
  const formattedValue = formatter(value);

  const [hasUserInput, setHasUserInput] = useState(false);
  const [textValue, setTextValue] = useState(formattedValue);

  // A disabled or read-only field can not be changed, so the calendar does
  // not open, and closes if it was open. Typed text is thrown away.
  if (locked && open) {
    setOpen(false);
  }
  if (locked && hasUserInput) {
    setHasUserInput(false);
  }
  // A new value from outside, like a reset button, replaces typed text
  // that was not saved.
  const [shownValue, setShownValue] = useState(formattedValue);
  if (formattedValue !== shownValue) {
    setShownValue(formattedValue);
    setHasUserInput(false);
  }
  // It also ends a range the user was picking, so the next day starts a
  // new one. By the days, so a parent that renders the same range again
  // keeps the start day.
  const dayOf = (date: Date | null | undefined) =>
    date ? startOfDay(date).getTime() : null;
  const valueKey = `${dayOf(value?.start)}-${dayOf(value?.end)}`;
  const [draftValueKey, setDraftValueKey] = useState(valueKey);
  if (valueKey !== draftValueKey) {
    setDraftValueKey(valueKey);
    setDraft(null);
  }

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const skipOpenOnFocusRef = useRef(false);
  // Set by a press in the calendar, until the input loses or gets focus.
  const pressInCalendarRef = useRef(false);
  // Typed text that the blur did not save, as focus went into the calendar.
  const saveOnCloseRef = useRef(false);
  // A press that no blur came after ends when the calendar closes. Else the
  // next blur would not save the text typed after that.
  useSafeLayoutEffect(() => {
    if (!open) {
      pressInCalendarRef.current = false;
    }
  }, [open]);
  const [focusAfterPick, setFocusAfterPick] = useState(false);
  // A new calendar when focus comes back to the input while it is open. A
  // calendar the user has used moves focus to its day when the value
  // changes, and a typed range saved on Tab would take focus back.
  const [calendarKey, setCalendarKey] = useState(0);
  const mergedRef = useForkedRef(ref, inputRef);
  // A <fieldset> around the field can be disabled while the calendar is
  // open. The calendar is in a portal, outside the fieldset, so it is
  // closed then, and a pick that comes first is ignored.
  const isLocked = () => locked || isDisabledField(inputRef.current);
  useOnDisabled(inputRef, open, () => closeCalendar(false));

  const setFormStartRef = useRef<(value: string) => void>(null);
  const setFormEndRef = useRef<(value: string) => void>(null);
  const markSaved = useSaveBeforeSubmit(inputRef, hasUserInput, () =>
    flushSync(() => {
      saveOnCloseRef.current = false;
      finishTyping();
    }),
  );

  const commit = (next: DateRange | null) => {
    if (!controlled) {
      setOwnValue(next);
    }
    // Before onChange, so a form that is read, checked or sent there has the
    // new dates.
    inputRef.current!.value = formatter(next);
    setFormStartRef.current?.(toFormDate(next?.start));
    setFormEndRef.current?.(toFormDate(next?.end));
    markSaved();
    onChange?.(next);
  };

  // Without `value`, a form reset goes back to `defaultValue`. With
  // `value`, the field shows the parent's value again. The browser shows
  // the text at once, so a form read right after the reset gets it.
  const resetValue = controlled ? value : validRange(defaultValue);
  const resetText = controlled ? formattedValue : formatter(resetValue);
  const resets = useFormReset(
    inputRef,
    () => {
      if (!controlled) {
        setOwnValue(resetValue);
      }
      saveOnCloseRef.current = false;
      setHasUserInput(false);
      setTextValue(resetText);
      setDraft(null);
    },
    true,
    resetText,
  );

  // The input handles Escape itself. For Escape in the calendar, Ariakit
  // asks `hideOnEscape` before the calendar handles the key, and closes
  // after it. So the Escape is only noted there, and the close happens in
  // `setOpen`.
  const popupEscape = usePopupEscape();
  const escapeRef = useRef(false);

  // Ariakit places the calendar below the input, or above when there is more
  // room, and closes it on Escape and on clicks and focus outside.
  const popover = Ariakit.usePopoverStore({
    open,
    setOpen: (next) => {
      /* v8 ignore else -- Ariakit only closes the calendar */
      if (!next) {
        popupEscape.onOpenChange(false);
        if (escapeRef.current) {
          // Escape throws away typed text and the start day, and gives
          // focus back to the input.
          escapeRef.current = false;
          closeCalendar(false);
          discardTyping();
          focusInput();
        } else {
          // Like on a click outside: a close that saves the typed text.
          closeCalendar(true);
        }
      } else {
        setOpen(true);
      }
    },
    placement: 'bottom-start',
  });
  useSafeLayoutEffect(() => {
    popover.setAnchorElement(inputRef.current);
  }, [popover]);
  // In a portal, the calendar is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  const portalRoot = usePortalRoot(popover);

  const handleTyping = (text: string) => {
    // Text that is changed back is not typed text. Reading it would lose what
    // it does not show, like the time of a date.
    setHasUserInput(text !== formattedValue);
    setTextValue(text);
  };
  useTextBeforeHydration(inputRef, formattedValue, handleTyping, () =>
    finishTyping(),
  );

  // Move focus to the input without opening the picker again. When focus is
  // already there, no focus event comes to clear the flag.
  const focusInput = () => {
    if (getActiveElement(inputRef.current) !== inputRef.current) {
      skipOpenOnFocusRef.current = true;
      inputRef.current?.focus();
    }
  };

  // After the calendar has rendered the new range, as it moves focus to it.
  useEffect(() => {
    if (focusAfterPick) {
      setFocusAfterPick(false);
      focusInput();
    }
  }, [focusAfterPick]);

  // For the start of a day, like the calendar. `minDate` may have a time.
  const isAllowed = (day: Date) =>
    !(
      (minDate && day < startOfDay(minDate)) ||
      (maxDate && day > startOfDay(maxDate)) ||
      isDateDisabled?.(day)
    );

  const deferBlur = useDeferBlurOnReset(
    resets,
    inputRef,
    hasUserInput ? textValue : null,
    () => finishTyping(),
    () => discardTyping(),
  );

  const commitFromText = () => {
    if (deferBlur()) {
      return true;
    }
    if (textValue.trim() === '') {
      setHasUserInput(false);
      setTextValue(formatter(null));
      commit(null);
      return true;
    }
    const parsed = parseInput
      ? parseInput(textValue)
      : parseShortDateRange(textValue, code);
    // A custom parser like `(text) => new Date(text)` can give an Invalid
    // Date. Both ends are needed, in the order of the calendar. Whole days,
    // like the calendar gives, also to `isDateDisabled`.
    const parsedStart = validDate(parsed?.start);
    const parsedEnd = validDate(parsed?.end);
    if (!parsedStart || !parsedEnd) {
      return false;
    }
    const start = startOfDay(parsedStart);
    const end = startOfDay(parsedEnd);
    if (end < start || !isAllowed(start) || !isAllowed(end)) {
      return false;
    }
    const next = { start, end };
    // Before onChange, so an onChange that throws does not leave the text
    // waiting to be saved again.
    setHasUserInput(false);
    setTextValue(formatter(next));
    commit(next);
    return true;
  };

  const discardTyping = () => {
    setHasUserInput(false);
    setTextValue(formatter(value));
  };

  // Save typed dates when the user leaves the field. A range that is not
  // allowed is reset to the current value.
  const finishTyping = () => {
    if (hasUserInput && (isLocked() || !commitFromText())) {
      discardTyping();
    }
  };

  // Every close goes here. A start day without an end is thrown away. Text
  // typed before focus moved into the calendar is saved, or thrown away on
  // Escape, so the field never shows a range the app did not get.
  const closeCalendar = (save: boolean) => {
    try {
      if (saveOnCloseRef.current) {
        saveOnCloseRef.current = false;
        if (save) {
          finishTyping();
        } else {
          discardTyping();
        }
      }
    } finally {
      // Also when the app's onChange throws.
      setDraft(null);
      setOpen(false);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The user's handler runs first, and it or a parent can stop what the
    // keys do here.
    onKeyDown?.(event);
    if (event.defaultPrevented) {
      return;
    }
    if (isComposingKey(event.nativeEvent)) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      // Typed text is saved first, or thrown away. Else the blur, when
      // focus moves to a day, saves it and moves the calendar away from
      // the focused day. The calendar starts again from the value, as one
      // the user moved to another month, like with a swipe, stays there
      // when the value saved now, or with Enter before, is the same.
      setCalendarKey((key) => key + 1);
      finishTyping();
      openPicker(true);
    }
    // Only typed text is saved, and the form is not sent. Without typed
    // text, Enter sends the form as usual.
    if (event.key === 'Enter' && hasUserInput && !isLocked()) {
      event.preventDefault();
      commitFromText();
    }
    // Escape closes the calendar, or throws away typed text. Prevented, so
    // a Modal or a native <dialog> around the field stays open, and
    // Ariakit does not close the calendar again. Here and not in Ariakit,
    // so it also works when the user's handler stops the key there.
    if (event.key === 'Escape' && (open || hasUserInput)) {
      event.preventDefault();
      closeCalendar(false);
      discardTyping();
    }
  };

  const showClear = !!clearable && !!value && !locked;
  // The name of the popup and the calendar: the field's own name when it is
  // text, or "Choose dates".
  const calendarLabel =
    inputProps['aria-label'] ??
    (typeof inputProps.label === 'string'
      ? inputProps.label
      : t('dateRangePicker.choose'));
  // A tap on the clear button does not move focus to the input, as that
  // would open the on-screen keyboard.
  const clearByTouchRef = useRef(false);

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
        // A combobox with a dialog popup, like in the WAI-ARIA combobox
        // pattern. A text field can not have aria-expanded.
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        value={
          isResetting(resets)
            ? resetText
            : hasUserInput
              ? textValue
              : formattedValue
        }
        onFocus={(event) => {
          pressInCalendarRef.current = false;
          saveOnCloseRef.current = false;
          if (skipOpenOnFocusRef.current) {
            skipOpenOnFocusRef.current = false;
            onFocus?.(event);
            return;
          }
          // The user is back in the input, to type. The new calendar does
          // not take focus, as openPicker(false) turns autoFocus off.
          if (open) {
            setCalendarKey((key) => key + 1);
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
        onChange={(event) => handleTyping(event.currentTarget.value)}
        onBlur={(event) => {
          // A press in the calendar, like on a day, keeps the typed text.
          // It is saved when the calendar closes.
          if (pressInCalendarRef.current) {
            saveOnCloseRef.current = true;
          } else {
            finishTyping();
          }
          pressInCalendarRef.current = false;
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
        onKeyDown={handleInputKeyDown}
        endAdornment={
          <span className={styles.end}>
            {showClear && (
              <Button
                tabIndex={-1}
                aria-label={t('dateRangePicker.clear')}
                variant="text"
                className={styles.clearButton}
                style={{ fontSize: 24, lineHeight: 1, padding: 0 }}
                onPointerDown={(event) => {
                  clearByTouchRef.current = event.pointerType !== 'mouse';
                }}
                // Focus stays where it is. A blur of the input would save
                // the text the clear throws away. A press that is let go
                // somewhere else keeps the text.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  if (isLocked()) {
                    return;
                  }
                  const byTouch = clearByTouchRef.current;
                  clearByTouchRef.current = false;
                  closeCalendar(false);
                  setHasUserInput(false);
                  setTextValue(formatter(null));
                  commit(null);
                  if (!byTouch) {
                    focusInput();
                  }
                }}
              >
                <IoIosClose />
              </Button>
            )}
            <Button
              tabIndex={-1}
              aria-label={t('dateRangePicker.choose')}
              disabled={locked}
              variant="text"
              className={styles.toggleButton}
              style={{ fontSize: 24, lineHeight: 1, padding: 0 }}
              onClick={() => {
                if (open) {
                  closeCalendar(true);
                } else {
                  openPicker(true);
                }
              }}
            >
              <IoIosCalendar />
            </Button>
          </span>
        }
      />
      {(['start', 'end'] as const).map((part) => {
        const name = part === 'start' ? startName : endName;
        return (
          name && (
            <FormValue
              key={part}
              name={name}
              form={inputProps.form}
              disabled={inputProps.disabled}
              value={toFormDate(value?.[part])}
              resetValue={toFormDate(resetValue?.[part])}
              ref={part === 'start' ? setFormStartRef : setFormEndRef}
            />
          )
        );
      })}

      {/* Portaled, so a parent with overflow hidden does not cut it off.
          Inside a Modal or a <dialog> it goes into it (see usePortalRoot). */}
      <OverlayPortal value={portalRoot.root}>
        <Ariakit.Popover
          id={popupId}
          store={popover}
          portal={portalRoot.portal}
          fixed={portalRoot.fixed}
          lang={portalRoot.lang}
          unmountOnHide
          // Tab from the input goes to the next field, not into the calendar.
          preserveTabOrder={false}
          // Focus is moved by hand: into the calendar only when it was opened
          // with the button or ArrowDown, and back to the input on Escape.
          autoFocusOnShow={false}
          autoFocusOnHide={false}
          gutter={4}
          overflowPadding={4}
          // Once placed, the popup can be lower than the day that got focus,
          // and its days scroll. Show that day.
          updatePosition={async ({ updatePosition }) => {
            await updatePosition();
            if (!pointerInCalendarRef.current) {
              revealFocusInPopup(popover.getState().popoverElement);
            }
          }}
          onFocus={(event) => {
            if (!pointerInCalendarRef.current) {
              revealFocusInPopup(event.currentTarget);
            }
          }}
          // No `overlap`: the calendar never covers the field, so a tap
          // there moves the caret and does not pick a day. When there is
          // little room, like on a phone with the keyboard open, it scrolls
          // (see DateRangePicker.module.scss).
          hideOnEscape={(event: globalThis.KeyboardEvent) => {
            // Ariakit keeps a closed calendar for a moment before it removes
            // it. An Escape then is for a Modal around the field.
            if (!open || !popupEscape.hideOnEscape(event)) {
              return false;
            }
            escapeRef.current = true;
            // Only for this key press.
            setTimeout(() => {
              escapeRef.current = false;
            });
            return true;
          }}
          // The dialog has the name of the field, like the calendar in it.
          aria-label={calendarLabel}
          // The input and its buttons are outside the popover, but clicks and
          // focus there must not close it.
          hideOnInteractOutside={(event) =>
            !containerRef.current?.contains(event.target as Node)
          }
          className={cx(styles.popover, themeScope?.className)}
          style={themeScope?.style}
          // Capture, so the flag is set before the calendar handles the key.
          onKeyDownCapture={(event) => {
            // A key that picks a word in an input method does not move
            // between days or pick one. It still does what it does there.
            if (isComposingKey(event.nativeEvent)) {
              event.stopPropagation();
              return;
            }
            touchInCalendarRef.current = false;
            pointerInCalendarRef.current = false;
          }}
          onPointerDown={(event) => {
            touchInCalendarRef.current = event.pointerType !== 'mouse';
            pointerInCalendarRef.current = true;
            // Only a press while the field has focus is followed by its blur.
            pressInCalendarRef.current =
              getActiveElement(inputRef.current) === inputRef.current;
          }}
          onKeyDown={(event) => {
            if (
              event.key !== 'Tab' ||
              event.defaultPrevented ||
              !isPopupEdge(event.currentTarget, event.target, event.shiftKey)
            ) {
              return;
            }
            event.preventDefault();
            if (event.shiftKey) {
              inputRef.current?.focus();
              return;
            }
            // Back to the field, so the next Tab goes to the next one.
            try {
              closeCalendar(true);
            } finally {
              focusInput();
            }
          }}
          // The browser took the finger to scroll or swipe, so no blur comes.
          onPointerCancel={() => {
            pressInCalendarRef.current = false;
          }}
        >
          <CalendarPopupContext value>
            <DateRangeCalendar
              key={calendarKey}
              value={draft ?? value}
              onChange={(range) => {
                if (isLocked()) {
                  closeCalendar(false);
                  return;
                }
                // The calendar always gives a start. Without an end, it
                // waits for the second day.
                if (!range?.start || !range.end) {
                  setDraft(range);
                  return;
                }
                // The start can have been picked before `minDate`, `maxDate`
                // or `isDateDisabled` changed, or come from a `value` with
                // only a start. Then the day picked now starts a new range.
                if (!isAllowed(startOfDay(range.start))) {
                  setDraft({ start: range.end, end: null });
                  return;
                }
                saveOnCloseRef.current = false;
                setFocusAfterPick(!touchInCalendarRef.current);
                setDraft(null);
                setOpen(false);
                setHasUserInput(false);
                setTextValue(formatter(range));
                commit(range);
              }}
              autoFocus={focusCalendar}
              minDate={minDate}
              maxDate={maxDate}
              isDateDisabled={isDateDisabled}
              locale={locale}
              weekStartsOn={weekStartsOn}
              aria-label={calendarLabel}
            />
          </CalendarPopupContext>
        </Ariakit.Popover>
      </OverlayPortal>
    </div>
  );
}

/**
 * A field for a range of dates, like the dates of a report or a booking.
 * Type the two dates, or pick them in the calendar it opens.
 */
// The words in it follow its own `locale` too, like the dates.
export function DateRangePicker(props: DateRangePickerProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <DateRangePickerContent {...props} />
    </LocaleTexts>
  );
}
