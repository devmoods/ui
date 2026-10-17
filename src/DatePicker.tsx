import styles from './DatePicker.module.scss';

import { format, isValid, parse, startOfDay } from 'date-fns';
import {
  type CSSProperties,
  type ComponentProps,
  type KeyboardEvent,
  useMemo,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { IoIosCalendar } from 'react-icons/io';

import { Button } from './Button';
import { Calendar, type CalendarProps } from './Calendar';
import { canUseDOM } from './dom';
import { Input } from './Input';
import { cx, useForkedRef } from './utils';

function defaultFormatDate(
  value: Date | null,
  locale: CalendarProps['locale'],
) {
  if (!value) {
    return '';
  }
  return format(value, 'yyyy-MM-dd', { locale });
}

function defaultParseInput(value: string, locale: CalendarProps['locale']) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = parse(trimmed, 'yyyy-MM-dd', new Date(), { locale });
  if (!isValid(parsed)) {
    return null;
  }
  return parsed;
}

export interface DatePickerProps
  extends
    Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'>,
    Pick<
      CalendarProps,
      'minDate' | 'maxDate' | 'isDateDisabled' | 'locale' | 'weekStartsOn'
    > {
  value?: Date | null;
  onChange?: (value: Date | null) => void;
  /**
   * Custom formatter for the input value.
   * Defaults to ISO-like `yyyy-MM-dd`.
   */
  formatDate?: (value: Date | null) => string;
  /**
   * Custom parser for the input value.
   * Defaults to `yyyy-MM-dd`.
   */
  parseInput?: (value: string) => Date | null;
}

export function DatePicker({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartsOn,
  formatDate,
  parseInput,
  ref,
  onFocus,
  onBlur,
  onClick,
  onKeyDown,
  inputClassName,
  ...inputProps
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  // Focus moves into the calendar only when it is opened on purpose, with the
  // button or the keyboard. When the input is clicked or focused, focus stays
  // in the input so the user can type a date.
  const [focusCalendar, setFocusCalendar] = useState(false);
  const openPicker = (moveFocus: boolean) => {
    setFocusCalendar(moveFocus);
    setOpen(true);
  };
  const formatter = useMemo(
    () =>
      formatDate
        ? formatDate
        : (date: Date | null) => defaultFormatDate(date, locale),
    [formatDate, locale],
  );
  const formattedValue = useMemo(
    () => formatter(value ?? null),
    [formatter, value],
  );

  const [hasUserInput, setHasUserInput] = useState(false);
  const [textValue, setTextValue] = useState(formattedValue);
  const [popoverStyles, setPopoverStyles] = useState<
    CSSProperties | undefined
  >();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const skipOpenOnFocusRef = useRef(false);
  const mergedRef = useForkedRef(ref, inputRef);

  // Close on outside click.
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
      // Move focus back to the input without opening the picker again. When
      // focus is already there, no focus event comes to clear the flag.
      if (document.activeElement !== inputRef.current) {
        skipOpenOnFocusRef.current = true;
        inputRef.current?.focus();
      }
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

  // Reposition popover relative to the input when open.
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
        width: inputRect.width,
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

  const parseFromText = () => {
    const parser = parseInput
      ? parseInput
      : (raw: string) => defaultParseInput(raw, locale);
    return parser(textValue);
  };

  const commitFromText = () => {
    const nextDate = parseFromText();
    if (!nextDate) {
      // Text that is not a date is not the same as an empty field.
      if (textValue.trim() !== '') {
        return false;
      }
      onChange?.(null);
      setHasUserInput(false);
      setTextValue(formatter(null));
      return true;
    }

    // Compare whole days, like the calendar does. `minDate` may have a time.
    const day = startOfDay(nextDate);
    if (
      (minDate && day < startOfDay(minDate)) ||
      (maxDate && day > startOfDay(maxDate)) ||
      isDateDisabled?.(nextDate)
    ) {
      return false;
    }

    onChange?.(nextDate);
    setHasUserInput(false);
    setTextValue(formatter(nextDate));
    return true;
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openPicker(true);
    }
    if (event.key === 'Enter') {
      commitFromText();
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setHasUserInput(false);
      setTextValue(formatter(value ?? null));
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
      >
        <div className={styles.popoverInner}>
          <Calendar
            value={value}
            onChange={(date) => {
              setOpen(false);
              setHasUserInput(false);
              setTextValue(formatter(date));
              onChange?.(date);
            }}
            autoFocus={focusCalendar}
            minDate={minDate}
            maxDate={maxDate}
            isDateDisabled={isDateDisabled}
            locale={locale}
            weekStartsOn={weekStartsOn}
            aria-label={inputProps['aria-label'] ?? 'Choose date'}
          />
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
        onFocus={(event) => {
          if (skipOpenOnFocusRef.current) {
            skipOpenOnFocusRef.current = false;
            onFocus?.(event);
            return;
          }
          openPicker(false);
          onFocus?.(event);
        }}
        onClick={(event) => {
          if (!open) {
            openPicker(false);
          }
          onClick?.(event);
        }}
        onChange={(event) => {
          setHasUserInput(true);
          setTextValue(event.currentTarget.value);
        }}
        onBlur={(event) => {
          // Save a typed date when the user leaves the field. A date that is
          // not allowed is reset to the current value.
          if (hasUserInput && !commitFromText()) {
            setHasUserInput(false);
            setTextValue(formatter(value ?? null));
          }
          onBlur?.(event);
        }}
        onKeyDown={handleInputKeyDown}
        endAdornment={
          <Button
            tabIndex={-1}
            variant="text"
            style={{ fontSize: 24, lineHeight: 1, padding: 0 }}
            onClick={() => (open ? setOpen(false) : openPicker(true))}
          >
            <IoIosCalendar />
          </Button>
        }
        inputClassName={cx(inputClassName)}
      />

      {renderPopover()}
    </div>
  );
}
