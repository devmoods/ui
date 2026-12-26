import styles from './DatePicker.module.scss';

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
import { IoIosCalendar } from 'react-icons/io';

import { getActiveElement } from './activeElement';
import { Button } from './Button';
import { Calendar, type CalendarProps } from './Calendar';
import { CalendarPopupContext } from './calendarPopupContext';
import {
  formatShortDate,
  localeCode,
  parseShortDate,
  toFormDate,
  validDate,
} from './dateLocale';
import { FormValue } from './FormValue';
import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { isControlled } from './isControlled';
import { isPopupEdge } from './isPopupEdge';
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

export interface DatePickerProps
  extends
    Omit<
      ComponentProps<typeof Input>,
      'type' | 'value' | 'defaultValue' | 'onChange'
    >,
    Pick<
      CalendarProps,
      'minDate' | 'maxDate' | 'isDateDisabled' | 'locale' | 'weekStartsOn'
    > {
  /** The date. With `value`, the field is controlled. */
  value?: Date | null;
  /** The first date of a field that keeps its own value. */
  defaultValue?: Date | null;
  onChange?: (value: Date | null) => void;
  /**
   * The name in a form. It sends the date like `2026-10-20` in every locale, and
   * not the text in the field.
   */
  name?: string;
  /**
   * Custom formatter for the input value. Defaults to how the locale writes
   * dates, like `20.10.2026` for `nb-NO`, or `2026-10-20` without a locale.
   */
  formatDate?: (value: Date | null) => string;
  /**
   * Custom parser for the input value. The default reads the locale's
   * format with any separator, and ISO dates like `2026-10-20`.
   */
  parseInput?: (value: string) => Date | null;
}

function DatePickerContent({
  controlled,
  value: valueProp,
  defaultValue,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale: localeProp,
  weekStartsOn,
  formatDate,
  parseInput,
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
}: DatePickerProps & { controlled: boolean }) {
  const t = useText();
  const [ownValue, setOwnValue] = useState(defaultValue);
  // An Invalid Date, like `new Date(badApiText)`, shows an empty field.
  const value = validDate(controlled ? valueProp : ownValue);
  const [open, setOpen] = useState(false);
  const popupId = useId();
  // Focus moves into the calendar only when it is opened on purpose, with the
  // button or the keyboard. When the input is clicked or focused, focus stays
  // in the input so the user can type a date.
  const [focusCalendar, setFocusCalendar] = useState(false);
  // Set when the last press in the calendar was a touch or a pen. Focus in
  // the input would then open the on-screen keyboard, so it is left alone.
  // After a key, a mouse click or a screen reader click, focus goes back to
  // the input, so the user keeps their place in the form.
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
    setOpen(true);
  };
  const locale = useLocaleProp(localeProp);
  const code = localeCode(locale);
  const formatter = useMemo(
    () =>
      formatDate
        ? formatDate
        : (date: Date | null) => (date ? formatShortDate(date, code) : ''),
    [formatDate, code],
  );
  // Written again in each render. The day of a date is another one when the
  // machine gets a new time zone.
  const formattedValue = formatter(value);

  const [hasUserInput, setHasUserInput] = useState(false);
  const [textValue, setTextValue] = useState(formattedValue);

  // A disabled or read-only field can not be changed, so the calendar does
  // not open, and closes if it was open. Typed text that was waiting for
  // the calendar to close is thrown away, as onChange can not run here.
  if (locked && open) {
    setOpen(false);
  }
  if (locked && hasUserInput) {
    setHasUserInput(false);
  }
  // A new value from outside, like a reset button, replaces typed text
  // that was not saved. Else the field would keep showing the old text.
  const [shownValue, setShownValue] = useState(formattedValue);
  if (formattedValue !== shownValue) {
    setShownValue(formattedValue);
    setHasUserInput(false);
  }

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const skipOpenOnFocusRef = useRef(false);
  // Set by a press in the calendar, until the input loses or gets focus.
  // On a phone, focus moves after the finger is lifted.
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
  // Without `value`, a form reset goes back to `defaultValue`.
  const resetValue = controlled ? value : validDate(defaultValue);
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
      setOpen(false);
    },
    true,
    resetText,
  );
  const [focusAfterPick, setFocusAfterPick] = useState(false);
  // A new calendar when focus comes back to the input while it is open. A
  // calendar the user has used moves focus to its day when the value
  // changes, and a typed date saved on Tab would take focus back.
  const [calendarKey, setCalendarKey] = useState(0);
  const mergedRef = useForkedRef(ref, inputRef);
  // A <fieldset> around the field can be disabled while the calendar is
  // open. The calendar is in a portal, outside the fieldset, so it is
  // closed then, and a pick that comes first is ignored.
  const isLocked = () => locked || isDisabledField(inputRef.current);
  useOnDisabled(inputRef, open, () => closeCalendar(false));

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
      // The field opens the calendar itself: there is no disclosure for
      // Ariakit to open it. An open from Ariakit is still kept.
      /* v8 ignore else -- Ariakit only closes the calendar */
      if (!next) {
        popupEscape.onOpenChange(false);
        if (escapeRef.current) {
          // Escape throws away typed text, and gives focus back to the
          // input.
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
    saveTyping(),
  );

  // Move focus to the input without opening the picker again. When focus is
  // already there, no focus event comes to clear the flag.
  const focusInput = () => {
    if (getActiveElement(inputRef.current) !== inputRef.current) {
      skipOpenOnFocusRef.current = true;
      inputRef.current?.focus();
    }
  };

  // After the calendar has rendered the new day, as it moves focus to it.
  useEffect(() => {
    if (focusAfterPick) {
      setFocusAfterPick(false);
      focusInput();
    }
  }, [focusAfterPick]);

  const setFormValueRef = useRef<(value: string) => void>(null);
  const isPart = useIsPartOfField();
  const markSaved = useSaveBeforeSubmit(inputRef, hasUserInput && !isPart, () =>
    flushSync(saveTyping),
  );

  const commit = (next: Date | null) => {
    if (!controlled) {
      setOwnValue(next);
    }
    // Before onChange, so a form that is read, checked or sent there has the
    // new date.
    inputRef.current!.value = formatter(next);
    setFormValueRef.current?.(toFormDate(next));
    markSaved();
    onChange?.(next);
  };

  const parseFromText = () => {
    const parser = parseInput
      ? parseInput
      : (raw: string) => parseShortDate(raw, code);
    return parser(textValue);
  };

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
    // A custom parser like `(text) => new Date(text)` can give an Invalid Date.
    const nextDate = validDate(parseFromText());
    if (!nextDate) {
      // Text that is not a date is not the same as an empty field.
      if (textValue.trim() !== '') {
        return false;
      }
      // Before onChange, so an onChange that throws does not leave the
      // text waiting to be saved again.
      setHasUserInput(false);
      setTextValue(formatter(null));
      commit(null);
      return true;
    }

    // Compare whole days, like the calendar does. `minDate` may have a time.
    const day = startOfDay(nextDate);
    if (
      (minDate && day < startOfDay(minDate)) ||
      (maxDate && day > startOfDay(maxDate)) ||
      isDateDisabled?.(day)
    ) {
      return false;
    }

    setHasUserInput(false);
    setTextValue(formatter(nextDate));
    commit(nextDate);
    return true;
  };

  const discardTyping = () => {
    setHasUserInput(false);
    setTextValue(formatter(value));
  };

  // Save a typed date when the user leaves the field. A date that is not
  // allowed is reset to the current value.
  const finishTyping = () => {
    if (hasUserInput && (isLocked() || !commitFromText())) {
      discardTyping();
    }
  };

  // Every close goes here. Text typed before focus moved into the calendar
  // is saved, or thrown away on Escape, so the field never shows a date the
  // app did not get.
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
      setOpen(false);
    }
  };

  const saveTyping = () => {
    saveOnCloseRef.current = false;
    finishTyping();
  };

  const isClearPress = useTypedText(hasUserInput, {
    save: saveTyping,
    drop: () => {
      closeCalendar(false);
      discardTyping();
    },
  });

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
    // Only typed text is saved. Without it, the text may be older than the
    // value, which can have changed from outside. The form is not sent: the
    // app would not have the new date yet, or the text is not a date the
    // user can fix. Without typed text, Enter sends the form as usual.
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

  const calendarLabel =
    inputProps['aria-label'] ??
    (typeof inputProps.label === 'string' && inputProps.label.trim()
      ? inputProps.label
      : t('datePicker.choose'));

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
        // Tells screen readers that the field opens a calendar, and whether
        // it is open. A text field can not have aria-expanded, so it is a
        // combobox with a dialog popup, like in the WAI-ARIA combobox
        // pattern.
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
          // Saving it now would show its month, and the pressed day would be
          // gone before the click. It is saved when the calendar closes.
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
          <Button
            tabIndex={-1}
            aria-label={t('datePicker.choose')}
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
        }
        inputClassName={cx(inputClassName)}
      />
      {name && (
        <FormValue
          name={name}
          form={inputProps.form}
          disabled={inputProps.disabled}
          value={toFormDate(value)}
          resetValue={toFormDate(resetValue)}
          ref={setFormValueRef}
        />
      )}

      {/* Portaled, so a parent with overflow hidden does not cut it off.
          Inside a Modal or a <dialog> it goes into it (see usePortalRoot). */}
      <OverlayPortal value={portalRoot.root}>
        <Ariakit.Popover
          aria-label={calendarLabel}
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
          // Not as wide as the input: the calendar stops at 21rem, and a wider
          // wrapper would leave an empty strip next to it that takes clicks.
          // The width is set in DatePicker.module.scss.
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
          // (see DatePicker.module.scss).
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
          // The input and its button are outside the popover, but clicks and
          // focus there must not close it.
          hideOnInteractOutside={(event) =>
            !containerRef.current?.contains(event.target as Node) &&
            !isClearPress(event)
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
            <Calendar
              key={calendarKey}
              value={value}
              onChange={(date) => {
                if (isLocked()) {
                  closeCalendar(false);
                  return;
                }
                saveOnCloseRef.current = false;
                setFocusAfterPick(!touchInCalendarRef.current);
                setOpen(false);
                setHasUserInput(false);
                setTextValue(formatter(date));
                commit(date);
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

// The words in it follow its own `locale` too, like the dates.
export function DatePicker(props: DatePickerProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <DatePickerContent {...props} controlled={isControlled(props)} />
    </LocaleTexts>
  );
}
