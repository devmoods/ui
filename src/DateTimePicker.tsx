import styles from './DateTimePicker.module.scss';
import formStyles from './Form.module.scss';

import { addDays, isSameDay } from 'date-fns';
import {
  type ComponentPropsWithRef,
  type FocusEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { IoIosClose } from 'react-icons/io';

import { Button } from './Button';
import { localeCode, validDate } from './dateLocale';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { HelperText, TextErrorMessage } from './Form';
import { LocaleTexts } from './LocaleTexts';
import { TimePicker, type TimePickerProps } from './TimePicker';
import { useFormReset } from './useFormReset';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

export interface DateTimePickerProps
  extends
    // No `defaultValue`: the field always shows `value`.
    Omit<
      ComponentPropsWithRef<'div'>,
      | 'children'
      | 'defaultValue'
      | 'onBlur'
      | 'onChange'
      | 'onFocus'
      | 'onKeyDown'
    >,
    Pick<
      DatePickerProps,
      | 'disabled'
      | 'error'
      | 'form'
      | 'hint'
      | 'isDateDisabled'
      | 'label'
      | 'locale'
      | 'onKeyDown'
      | 'readOnly'
      | 'required'
      | 'size'
      | 'weekStartsOn'
    >,
    Pick<TimePickerProps, 'step' | 'use12Hour'> {
  /** The date and time, in the time zone of the browser. */
  value?: Date | null;
  /**
   * Called with a `Date` when both the date and the time are filled in, and
   * with `null` when one of them is emptied.
   */
  onChange?: (value: Date | null) => void;
  /**
   * The first moment that can be picked, like `new Date()` for not before
   * now. The time counts too, in whole minutes.
   */
  min?: Date | null;
  /** The last moment that can be picked. The time counts too. */
  max?: Date | null;
  /** Show a button that empties both the date and the time. */
  clearable?: boolean;
  /**
   * The name in a form. It sends `value` in the format of a native
   * `datetime-local` field, like `2026-10-20T14:30`, in every locale.
   */
  name?: string;
  /** Called when focus moves into the date or time from outside. */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when focus leaves the date or time, also into the calendar or
   * the list of times, but not when it moves from one field to the other.
   */
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
}

interface Parts {
  date: Date | null;
  /** Like `14:30`. */
  time: string | null;
}

const empty: Parts = { date: null, time: null };

const pad = (number: number, length = 2) =>
  String(number).padStart(length, '0');

const timeOf = (date: Date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

// The format of a native `datetime-local` field.
const toFormValue = (date: Date) =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${timeOf(date)}`;

function joinParts(date: Date, time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const joined = new Date(date);
  joined.setHours(hours, minutes, 0, 0);
  return joined;
}

/** The last time of a day that TimePicker can pick with this step. */
function lastTimeOfDay(step = 60) {
  const minutes = step >= 60 && step < Infinity ? Math.floor(step / 60) : 1;
  return `23:${pad(Math.floor(59 / minutes) * minutes)}`;
}

function DateTimePickerContent({
  value: valueProp,
  onChange,
  min: minProp,
  max: maxProp,
  isDateDisabled,
  step,
  use12Hour,
  locale,
  weekStartsOn,
  clearable,
  label,
  hint,
  error,
  size,
  disabled,
  readOnly,
  required,
  name,
  form,
  autoFocus,
  onFocus,
  onBlur,
  onKeyDown,
  ref,
  className,
  style,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: DateTimePickerProps) {
  const t = useText();
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRef = useForkedRef(ref, rootRef);
  const dateRef = useRef<HTMLInputElement>(null);

  // An Invalid Date, like `new Date(badApiText)`, shows empty fields.
  const value = validDate(valueProp);
  const min = validDate(minProp);
  const max = validDate(maxProp);

  // A date without a time, or a time without a date. The app has `null`
  // then. A `value` from the app replaces it.
  const [draft, setDraft] = useState<Parts | null>(null);
  if (value && draft) {
    setDraft(null);
  }

  const parts: Parts = value
    ? { date: value, time: timeOf(value) }
    : (draft ?? empty);
  const isEmpty = !parts.date && !parts.time;
  const isHalfFilled = !parts.date !== !parts.time;

  // A form reset shows the value of the app again.
  useFormReset(dateRef, () => setDraft(null));

  // In whole minutes, as the time in the field has no seconds.
  const isAllowed = (moment: Date) =>
    !(min && moment < joinParts(min, timeOf(min))) && !(max && moment > max);

  const change = (changed: Partial<Parts>) => {
    const { date, time } = { ...parts, ...changed };
    if (date && time) {
      // The same moment is kept as it is, with its seconds.
      if (value && isSameDay(date, value) && time === timeOf(value)) {
        return;
      }

      const moment = joinParts(date, time);
      if (isAllowed(moment)) {
        setDraft(null);
        onChange?.(moment);
        return;
      }
    }

    // When the two do not fit together, only the new one is kept, so the
    // user sees that the other must be picked again.
    setDraft(date && time ? { ...empty, ...changed } : { date, time });
    if (value) {
      onChange?.(null);
    }
  };

  const clear = () => {
    // Safari can leave focus in a field when a button is tapped. The blur
    // saves or drops typed text, so it does not stay after the clear.
    const focused =
      rootRef.current!.querySelector<HTMLInputElement>('input:focus');
    if (isEmpty && !focused) {
      return;
    }
    focused?.blur();
    setDraft(null);
    onChange?.(null);
  };

  // With `autoFocus`, the date gets focus before the ref is set.
  const isInside = (element: EventTarget | null) =>
    !!rootRef.current?.contains(element as Node | null);

  const fieldProps = {
    disabled,
    readOnly,
    form,
    // Like a native `datetime-local` field, the browser does not send a
    // form with only a date or only a time.
    required: required || isHalfFilled,
    'aria-invalid': error ? true : ariaInvalid,
    'aria-describedby':
      cx(describedBy, !!hint && `${id}-hint`, !!error && `${id}-error`) ||
      undefined,
    onKeyDown,
    onFocus: (event: FocusEvent<HTMLInputElement>) => {
      if (!isInside(event.relatedTarget)) {
        onFocus?.(event);
      }
    },
    onBlur: (event: FocusEvent<HTMLInputElement>) => {
      if (!isInside(event.relatedTarget)) {
        onBlur?.(event);
      }
    },
  };

  return (
    <div
      role="group"
      aria-labelledby={label ? `${id}-label` : undefined}
      {...props}
      ref={mergedRef}
      className={cx(styles.root, className)}
      style={{ maxWidth: size, ...style }}
    >
      {label && (
        <div id={`${id}-label`} className={formStyles.label}>
          {label}
        </div>
      )}
      {hint && <HelperText id={`${id}-hint`}>{hint}</HelperText>}

      <div className={styles.row}>
        <div className={styles.fields}>
          <DatePicker
            {...fieldProps}
            ref={dateRef}
            aria-label={t('dateTimePicker.date')}
            className={styles.date}
            // The user asked for it.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={autoFocus}
            value={parts.date}
            onChange={(date) => change({ date })}
            // A day where every time is before `min` can not be picked.
            minDate={
              min && timeOf(min) > lastTimeOfDay(step)
                ? addDays(min, 1)
                : (min ?? undefined)
            }
            maxDate={max ?? undefined}
            isDateDisabled={isDateDisabled}
            locale={locale}
            weekStartsOn={weekStartsOn}
          />
          <TimePicker
            {...fieldProps}
            aria-label={t('dateTimePicker.time')}
            className={styles.time}
            value={parts.time}
            onChange={(time) => change({ time })}
            min={
              min && parts.date && isSameDay(parts.date, min)
                ? timeOf(min)
                : undefined
            }
            max={
              max && parts.date && isSameDay(parts.date, max)
                ? timeOf(max)
                : undefined
            }
            step={step}
            use12Hour={use12Hour}
            locale={localeCode(locale)}
          />
        </div>

        {clearable && (
          // Always there, so the fields keep their size and focus stays on
          // the button after a clear.
          <Button
            variant="text"
            className={styles.clear}
            icon={<IoIosClose />}
            aria-label={t('dateTimePicker.clear')}
            aria-disabled={isEmpty || undefined}
            disabled={disabled || readOnly}
            onClick={clear}
          />
        )}
      </div>

      {error && (
        <TextErrorMessage id={`${id}-error`} role="alert">
          {error}
        </TextErrorMessage>
      )}

      {name && (
        <input
          type="hidden"
          name={name}
          form={form}
          disabled={disabled}
          value={value ? toFormValue(value) : ''}
        />
      )}
    </div>
  );
}

/**
 * A field for a date and a time, like when a meeting starts. It is a
 * `DatePicker` and a `TimePicker` with one label, one error and one value.
 */
// The words in it follow its own `locale` too, like the dates.
export function DateTimePicker(props: DateTimePickerProps) {
  return (
    <LocaleTexts locale={props.locale}>
      <DateTimePickerContent {...props} />
    </LocaleTexts>
  );
}
