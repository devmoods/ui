import styles from './DateTimePicker.module.scss';
import formStyles from './Form.module.scss';

import { isSameDay, startOfDay } from 'date-fns';
import {
  type ComponentPropsWithRef,
  type FocusEvent,
  type RefObject,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { IoIosClose } from 'react-icons/io';

import { Button } from './Button';
import { localeCode, validDate } from './dateLocale';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { HelperText, TextErrorMessage } from './Form';
import { FormValue } from './FormValue';
import { LocaleTexts } from './LocaleTexts';
import { TimePicker, type TimePickerProps } from './TimePicker';
import { type TypedText, TypedTextContext } from './typedTextContext';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSaveBeforeSubmit } from './useSaveBeforeSubmit';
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
  /** Called when focus moves into the date or time from another place. */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  /**
   * Called when focus leaves the date or time, also to a button, the
   * calendar or the list of times, but not when it moves between the two.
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

const MINUTE = 60_000;

/**
 * The moments with this date and time. Most often one. None when the clocks
 * skip the time in spring, and two when they repeat it in autumn. Clocks
 * move an hour, or half an hour on Lord Howe Island.
 */
function momentsOf(date: Date, time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const first = new Date(date);
  first.setHours(hours, minutes, 0, 0);

  return [0, 30, 60]
    .map((later) => new Date(first.getTime() + later * MINUTE))
    .filter((moment) => timeOf(moment) === time && isSameDay(moment, date));
}

/**
 * The first and the last time of the day from `min` to `max`, as the clock
 * shows them. When the clocks go back, 02:45 can come before 02:00, so the
 * hour after `min` and the hour before `max` are looked at too.
 */
function timeLimits(day: Date, min: Date | null, max: Date | null) {
  const timesFrom = (limit: Date, direction: 1 | -1) =>
    Array.from(
      { length: 61 },
      (_, minutes) => new Date(limit.getTime() + direction * minutes * MINUTE),
    )
      .filter((moment) => isSameDay(moment, day))
      .map(timeOf)
      .sort();

  return {
    first: min && isSameDay(day, min) ? timesFrom(min, 1)[0] : undefined,
    last: max && isSameDay(day, max) ? timesFrom(max, -1).at(-1) : undefined,
  };
}

/** Whether TimePicker has a time from `first` to `last` with this step. */
function hasStep(first = '00:00', last = '23:59', step = 60) {
  const size = step >= 60 && step < Infinity ? Math.floor(step / 60) : 1;
  const [hours, minutes] = first.split(':').map(Number);
  // The columns start again at 0 minutes in every hour.
  const next = Math.ceil(minutes / size) * size;
  const time =
    next < 60 ? `${pad(hours)}:${pad(next)}` : `${pad(hours + 1)}:00`;
  return time <= last;
}

/** What a picker tells about its typed text, and a way to save or drop it. */
function useTextOf(clearButtonRef: RefObject<HTMLElement | null>) {
  const textRef = useRef<TypedText>(null);
  const [isTyping, setIsTyping] = useState(false);
  const context = useMemo(
    () => ({ textRef, clearButtonRef, onTypingChange: setIsTyping }),
    [clearButtonRef],
  );
  return { textRef, isTyping, context };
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
  const timeRef = useRef<HTMLInputElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const dateText = useTextOf(clearButtonRef);
  const timeText = useTextOf(clearButtonRef);
  const isTyping = dateText.isTyping || timeText.isTyping;

  // An Invalid Date, like `new Date(badApiText)`, shows empty fields.
  const value = validDate(valueProp);
  const min = validDate(minProp);
  const max = validDate(maxProp);

  // A date without a time, or a time without a date. The app has `null`
  // then, so only a `Date` from the app replaces it, and not a new `null`.
  const [draft, setDraft] = useState<Parts | null>(null);
  if (value && draft) {
    setDraft(null);
  }

  const parts: Parts = value
    ? { date: value, time: timeOf(value) }
    : (draft ?? empty);
  const isEmpty = !parts.date && !parts.time && !isTyping;

  // A form reset shows the value of the app again.
  useFormReset(dateRef, () => setDraft(null));

  // The times to pick on a day, or null when there are none.
  const timesOf = (day: Date) => {
    const limits = timeLimits(day, min, max);
    return hasStep(limits.first, limits.last, step) ? limits : null;
  };

  const isDayDisabled = (day: Date) => !timesOf(day) || !!isDateDisabled?.(day);

  // In whole minutes, as the time in the field has no seconds.
  const isAllowed = (moment: Date) =>
    !(min && moment.getTime() < Math.floor(min.getTime() / MINUTE) * MINUTE) &&
    !(max && moment > max) &&
    // It can have been turned off after the date was picked.
    !isDayDisabled(startOfDay(moment));

  // Like a native `datetime-local` field, the browser does not send a form
  // with only a date or only a time.
  const isHalf = ({ date, time }: Parts) => !date !== !time;
  const isRequired = required || isHalf(parts);
  const setRequired = (isHalfFilled: boolean) => {
    for (const field of [dateRef.current!, timeRef.current!]) {
      field.required = required || isHalfFilled;
    }
  };
  // React only writes it when it changed since the last render, and `commit`
  // can have written it since then.
  useSafeLayoutEffect(() => setRequired(isHalf(parts)));

  const setFormValueRef = useRef<(value: string) => void>(null);
  const markSaved = useSaveBeforeSubmit(dateRef, isTyping, () => {
    flushSync(() => changeTogether({}, [dateText, timeText]));
  });

  const commit = (next: Date | null, shown: Parts) => {
    // Before onChange, so a form that is read, checked or sent there has the
    // new date. The picker that changed already shows its new text.
    if (!shown.date) {
      dateRef.current!.value = '';
    }
    if (!shown.time) {
      timeRef.current!.value = '';
    }
    setRequired(isHalf(shown));
    setFormValueRef.current?.(next ? toFormValue(next) : '');
    markSaved();
    onChange?.(next);
  };

  const change = (changed: Partial<Parts>) => {
    const { date, time } = { ...parts, ...changed };
    if (date && time) {
      // The same moment is kept as it is, with its seconds.
      if (value && isSameDay(date, value) && time === timeOf(value)) {
        return;
      }

      const moment = momentsOf(date, time).find(isAllowed);
      if (moment) {
        setDraft(null);
        commit(moment, { date, time });
        return;
      }
    }

    // When the two do not fit together, only the new one is kept, so the
    // user sees that the other must be picked again.
    const left = date && time ? { ...empty, ...changed } : { date, time };
    setDraft(left);
    if (value) {
      commit(null, left);
    }
  };

  // Typed text in both pickers is one change, so the app never gets the new
  // date with the old time. What they save is put in `togetherRef` first.
  const togetherRef = useRef<Partial<Parts> | null>(null);
  const changeTogether = (
    changed: Partial<Parts>,
    texts: ReturnType<typeof useTextOf>[],
  ) => {
    const together = { ...changed };
    togetherRef.current = together;
    try {
      for (const { textRef } of texts) {
        textRef.current?.save();
      }
    } finally {
      togetherRef.current = null;
    }
    if (Object.keys(together).length > 0) {
      change(together);
    }
  };

  const changePart = (
    changed: Partial<Parts>,
    other: ReturnType<typeof useTextOf>,
    otherRef: RefObject<HTMLInputElement | null>,
  ) => {
    if (togetherRef.current) {
      Object.assign(togetherRef.current, changed);
    } else if (otherRef.current!.matches(':focus')) {
      // The user is still typing there.
      change(changed);
    } else {
      // The other one can have text from before the page was hydrated.
      changeTogether(changed, [other]);
    }
  };

  const clear = () => {
    // Before focus moves, as the blur would save the typed text. Safari does
    // not focus a button that is clicked.
    flushSync(() => {
      dateText.textRef.current?.drop();
      timeText.textRef.current?.drop();
    });
    clearButtonRef.current?.focus();

    setDraft(null);
    if (value) {
      commit(null, empty);
    }
  };

  // Not the buttons, as only the date and the time tell when they lose
  // focus. With `autoFocus`, the date gets focus before the ref is set.
  const isDateOrTime = (element: EventTarget | null) =>
    !!rootRef.current?.contains(element as Node | null) &&
    (element as Element).matches('input');

  const fieldProps = {
    disabled,
    readOnly,
    form,
    required: isRequired,
    'aria-invalid': error ? true : ariaInvalid,
    'aria-describedby':
      cx(describedBy, !!hint && `${id}-hint`, !!error && `${id}-error`) ||
      undefined,
    onKeyDown,
    onFocus: (event: FocusEvent<HTMLInputElement>) => {
      if (!isDateOrTime(event.relatedTarget)) {
        onFocus?.(event);
      }
    },
    onBlur: (event: FocusEvent<HTMLInputElement>) => {
      if (!isDateOrTime(event.relatedTarget)) {
        onBlur?.(event);
      }
    },
  };

  // Without limits on a day with no times, so a typed time still moves to a
  // step. The day is emptied then, and the time is kept for the next one.
  const times = parts.date && timesOf(parts.date);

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
          <TypedTextContext value={dateText.context}>
            <DatePicker
              {...fieldProps}
              ref={dateRef}
              aria-label={t('dateTimePicker.date')}
              className={styles.date}
              // The user asked for it.
              // oxlint-disable-next-line jsx-a11y/no-autofocus
              autoFocus={autoFocus}
              value={parts.date}
              onChange={(date) => changePart({ date }, timeText, timeRef)}
              minDate={min ?? undefined}
              maxDate={max ?? undefined}
              isDateDisabled={isDayDisabled}
              locale={locale}
              weekStartsOn={weekStartsOn}
            />
          </TypedTextContext>
          <TypedTextContext value={timeText.context}>
            <TimePicker
              {...fieldProps}
              ref={timeRef}
              aria-label={t('dateTimePicker.time')}
              className={styles.time}
              value={parts.time}
              onChange={(time) => changePart({ time }, dateText, dateRef)}
              min={times?.first}
              max={times?.last}
              step={step}
              use12Hour={use12Hour}
              locale={localeCode(locale)}
            />
          </TypedTextContext>
        </div>

        {clearable && (
          // Always there, so the fields keep their size and focus stays on
          // the button after a clear.
          <Button
            ref={clearButtonRef}
            variant="text"
            className={styles.clear}
            icon={<IoIosClose />}
            aria-label={t('dateTimePicker.clear')}
            aria-disabled={isEmpty || undefined}
            disabled={disabled || readOnly}
            // Focus stays in the field until the click. A blur now would save
            // the typed text that the click drops.
            onMouseDown={(event) => event.preventDefault()}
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
        <FormValue
          name={name}
          form={form}
          disabled={disabled}
          value={value ? toFormValue(value) : ''}
          resetValue={value ? toFormValue(value) : ''}
          ref={setFormValueRef}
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
