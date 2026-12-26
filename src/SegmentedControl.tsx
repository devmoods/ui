import styles from './SegmentedControl.module.scss';

import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { isEmptyNode } from './isEmptyNode';
import { responsiveCss } from './responsiveCss';
import { useFormReset } from './useFormReset';
import { type ResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { createNamedContext, cx, useForkedRef } from './utils';

type SegmentIntent = 'warning' | 'danger' | 'success';

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: ReactNode;
  /** A number shown in a small badge after the label, like 12. */
  count?: ReactNode;
  /**
   * Colors the count, and fills the segment when it is chosen, like a
   * "Needs you" filter. The label must say it too: a color alone is not
   * read by screen readers.
   */
  intent?: SegmentIntent;
  disabled?: boolean;
  /** The name for screen readers, when `label` is only an icon. */
  'aria-label'?: string;
}

interface SegmentedControlBaseProps<T extends string> extends Omit<
  ComponentPropsWithRef<'div'>,
  'onChange' | 'defaultValue' | 'children'
> {
  /** The chosen value. Makes the control controlled. `null` is none. */
  value?: T | null;
  /** The first value when `value` is not set. */
  defaultValue?: T;
  /** The name of the radio buttons, for a form. */
  name?: string;
  /** The id of a form the radio buttons belong to, when it is not around. */
  form?: string;
  /** Turns off all options. An option's own `disabled` turns off one. */
  disabled?: boolean;
  size?: 's' | 'm';
  /**
   * Fills the width it has, with segments of the same width. Can be
   * responsive, like `[true, false, false]` for full width on phones.
   */
  fullWidth?: ResponsiveValue<boolean>;
}

/** Only `options`: `onChange` gets a value of their type. */
export interface SegmentedControlOptionsProps<
  T extends string = string,
> extends SegmentedControlBaseProps<T> {
  /** The options. Or give `<Segment>` children instead. */
  options: readonly SegmentedControlOption<T>[];
  children?: never;
  /** Gets the new value. `event.preventDefault()` keeps the old one. */
  onChange?: (value: T, event: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * `<Segment>` children, maybe with `options` too. A child can have any
 * value, so `onChange` gets a string.
 */
export interface SegmentedControlChildrenProps<
  T extends string = string,
> extends SegmentedControlBaseProps<T> {
  options?: readonly SegmentedControlOption<T>[];
  children: ReactNode;
  /** Gets the new value. `event.preventDefault()` keeps the old one. */
  onChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
}

export type SegmentedControlProps<T extends string = string> =
  | SegmentedControlOptionsProps<T>
  | SegmentedControlChildrenProps<T>;

interface SegmentedControlContextValue {
  name: string;
  form?: string;
  isChecked: (value: string) => boolean;
  /** What the radios go back to on a form reset. */
  isDefault: (value: string) => boolean;
  disabled?: boolean;
  select: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
}

const SegmentedControlContext =
  createNamedContext<SegmentedControlContextValue | null>(
    'SegmentedControlContext',
    null,
  );

// The DOM gives values as text, so values are compared as text.
const same = (a: unknown, b: unknown) => a != null && String(a) === String(b);

/**
 * A row of segments in a pill, where the user picks one, like "All",
 * "Open" and "Closed" over a list. It works like radio buttons: one tab
 * stop, arrow keys, and a value in a form.
 *
 * ```tsx
 * <SegmentedControl
 *   aria-label="Show"
 *   options={[
 *     { value: 'all', label: 'All', count: 12 },
 *     { value: 'open', label: 'Open', count: 3 },
 *   ]}
 *   value={filter}
 *   onChange={setFilter}
 * />
 * ```
 */
export function SegmentedControl<T extends string = string>(
  props: SegmentedControlOptionsProps<T>,
): ReactElement;
export function SegmentedControl<T extends string = string>(
  props: SegmentedControlChildrenProps<T>,
): ReactElement;
export function SegmentedControl<T extends string = string>({
  options,
  children,
  value,
  defaultValue,
  onChange,
  name,
  form,
  disabled,
  size = 'm',
  fullWidth = false,
  className,
  style,
  ref: userRef,
  ...props
}: SegmentedControlProps<T>) {
  // Radios only form a group (one tab stop, arrow keys) when they share a
  // name, so make one up when the user does not give one.
  const fallbackName = useId();
  const groupName = name || fallbackName;
  const uncontrolled = value === undefined;
  const [ownValue, setOwnValue] = useState(defaultValue);
  const selected = uncontrolled ? ownValue : value;
  // A form reset checks the radios that are checked by default: the
  // controlled value, or `defaultValue`.
  const resetValue = uncontrolled ? defaultValue : value;

  // The input the group finds its form by, for a reset, and whether the
  // user chose a segment after the last reset started.
  const resetRef = useRef<HTMLInputElement>(null);
  const chosenAfterReset = useRef(false);

  const contextValue = useMemo<SegmentedControlContextValue>(
    () => ({
      name: groupName,
      form,
      isChecked: (optionValue) => same(selected, optionValue),
      isDefault: (optionValue) => same(resetValue, optionValue),
      disabled,
      select: (optionValue, event) => {
        // A Segment child can give any text, which onChange takes then.
        onChange?.(optionValue as T, event);
        // `preventDefault()` in onChange keeps the value. The browser
        // checks the radio that was checked again.
        if (uncontrolled && !event.defaultPrevented) {
          chosenAfterReset.current = true;
          setOwnValue(optionValue as T);
        }
      },
    }),
    [groupName, form, selected, resetValue, disabled, uncontrolled, onChange],
  );

  // Without `value`, a form reset goes back to `defaultValue`. The group
  // listens, not each option, so it also works while there are no options.
  // useFormReset calls back after the reset. A choice the user made after
  // the reset started is kept. Not the radio that is checked then: React
  // may have checked the old value again in a render in between.
  useEffect(() => {
    const input = resetRef.current!;
    const root = input.getRootNode();
    const onResetStart = (event: Event) => {
      if (event.target === input.form) {
        chosenAfterReset.current = false;
      }
    };
    root.addEventListener('reset', onResetStart, true);
    return () => root.removeEventListener('reset', onResetStart, true);
  }, []);
  useFormReset(
    resetRef,
    () => {
      if (!chosenAfterReset.current) {
        setOwnValue(defaultValue);
      }
    },
    uncontrolled,
  );

  return (
    <SegmentedControlContext value={contextValue}>
      <div
        role="radiogroup"
        aria-disabled={disabled || undefined}
        {...props}
        ref={userRef}
        data-size={size}
        className={cx(styles.track, className)}
        style={
          {
            '--SegmentedControl-display': responsiveCss(fullWidth, (on) =>
              on ? 'flex' : 'inline-flex',
            ),
            // Full width shares the row by the theme's `flex` token.
            '--SegmentedControl-flex': responsiveCss(fullWidth, (on) =>
              on ? 'var(--segmented-control-flex, 1 1 0)' : '0 1 auto',
            ),
            // Full width also in a row of flex items. Else not stretched by
            // a column parent, like Stack.
            '--SegmentedControl-width': responsiveCss(fullWidth, (on) =>
              on ? '100%' : 'auto',
            ),
            '--SegmentedControl-align': responsiveCss(fullWidth, (on) =>
              on ? 'stretch' : 'flex-start',
            ),
            ...style,
          } as CSSProperties
        }
      >
        {options?.map((option) => (
          <Segment
            key={option.value}
            value={option.value}
            count={option.count}
            intent={option.intent}
            disabled={option.disabled}
            aria-label={option['aria-label']}
          >
            {option.label}
          </Segment>
        ))}
        {children}
        {/* Only to find the form on a reset. It has no name, so it sends
        nothing. */}
        <input ref={resetRef} type="hidden" form={form} />
      </div>
    </SegmentedControlContext>
  );
}

export interface SegmentProps extends Omit<
  ComponentPropsWithRef<'input'>,
  | 'value'
  | 'type'
  | 'children'
  | 'checked'
  | 'defaultChecked'
  | 'name'
  // The control's `form`, so all radios and its reset use the same form.
  | 'form'
> {
  value: string;
  /** A number shown in a small badge after the label, like 12. */
  count?: ReactNode;
  /** Colors the count, and fills the segment when it is chosen. */
  intent?: SegmentIntent;
  children?: ReactNode;
}

/**
 * One option of a `SegmentedControl`, for when the options are written as
 * children. `className` and `style` go to the segment, the other props to
 * its radio button.
 */
export function Segment({
  value,
  count,
  intent,
  children,
  className,
  style,
  disabled: ownDisabled,
  onChange,
  ref: userRef,
  ...props
}: SegmentProps) {
  const context = use(SegmentedControlContext);
  if (context == null) {
    throw new Error('Segment must be inside a SegmentedControl.');
  }
  const checked = context.isChecked(value);
  // A single option can be disabled even when the group is not.
  const disabled = context.disabled || ownDisabled;
  const isDefault = context.isDefault(value);

  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useForkedRef(userRef, inputRef);
  // React sets `defaultChecked` only on mount, so a form reset checked the
  // first value, not the one the app holds or the default.
  useSafeLayoutEffect(() => {
    inputRef.current!.defaultChecked = isDefault;
  }, [isDefault]);

  return (
    <label
      className={cx(styles.segment, className)}
      data-checked={checked}
      data-disabled={disabled || undefined}
      data-intent={intent}
      style={style}
    >
      <input
        {...props}
        ref={ref}
        className={cx('dmk-visually-hidden', styles.input)}
        type="radio"
        name={context.name}
        form={context.form}
        value={value}
        checked={checked}
        disabled={disabled}
        // The option's own onChange runs first, and can keep the group as
        // it is with preventDefault().
        onChange={(event) => {
          // An onClick that prevented the default stops the click, and the
          // browser checks the old radio again. React still sends the
          // change.
          if (event.nativeEvent.defaultPrevented) {
            return;
          }
          onChange?.(event);
          if (!event.defaultPrevented) {
            context.select(value, event);
          }
        }}
      />
      <span className={styles.label}>{children}</span>
      {!isEmptyNode(count) && (
        <>
          {/* A space, so a screen reader says "Open 3", not "Open3". */}{' '}
          <span className={styles.count}>{count}</span>
        </>
      )}
    </label>
  );
}
