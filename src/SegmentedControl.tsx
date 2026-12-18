import styles from './SegmentedControl.module.scss';

import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
  use,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { responsiveCss } from './responsiveCss';
import { useFormReset } from './useFormReset';
import { type ResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { createNamedContext, cx, useForkedRef } from './utils';

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: ReactNode;
  /** A number shown in a small badge after the label, like 12. */
  count?: ReactNode;
  disabled?: boolean;
  /** The name for screen readers, when `label` is only an icon. */
  'aria-label'?: string;
}

export interface SegmentedControlProps<T extends string = string> extends Omit<
  ComponentPropsWithRef<'div'>,
  'onChange' | 'defaultValue'
> {
  /** The options. Or give `<Segment>` children instead. */
  options?: readonly SegmentedControlOption<T>[];
  /** The chosen value. Makes the control controlled. `null` is none. */
  value?: T | null;
  /** The first value when `value` is not set. */
  defaultValue?: T;
  onChange?: (value: T, event: ChangeEvent<HTMLInputElement>) => void;
  /** The name of the radio buttons, for a form. */
  name?: string;
  /** Turns off all options. An option's own `disabled` turns off one. */
  disabled?: boolean;
  size?: 's' | 'm';
  /**
   * Fills the width it has, with segments of the same width. Can be
   * responsive, like `[true, false, false]` for full width on phones.
   */
  fullWidth?: ResponsiveValue<boolean>;
}

interface SegmentedControlContextValue {
  name: string;
  isChecked: (value: string) => boolean;
  /** What the radios go back to on a form reset. */
  isDefault: (value: string) => boolean;
  disabled?: boolean;
  uncontrolled: boolean;
  select: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  reset: () => void;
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
export function SegmentedControl<T extends string = string>({
  options,
  children,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  size = 'm',
  fullWidth = false,
  className,
  style,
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

  const contextValue = useMemo<SegmentedControlContextValue>(
    () => ({
      name: groupName,
      isChecked: (optionValue) => same(selected, optionValue),
      isDefault: (optionValue) => same(resetValue, optionValue),
      disabled,
      uncontrolled,
      select: (optionValue, event) => {
        if (uncontrolled) {
          setOwnValue(optionValue as T);
        }
        onChange?.(optionValue as T, event);
      },
      reset: () => setOwnValue(defaultValue),
    }),
    [
      groupName,
      selected,
      resetValue,
      disabled,
      uncontrolled,
      onChange,
      defaultValue,
    ],
  );

  return (
    <SegmentedControlContext value={contextValue}>
      <div
        role="radiogroup"
        aria-disabled={disabled || undefined}
        {...props}
        data-size={size}
        className={cx(styles.track, className)}
        style={
          {
            '--SegmentedControl-display': responsiveCss(fullWidth, (on) =>
              on ? 'flex' : 'inline-flex',
            ),
            '--SegmentedControl-flex': responsiveCss(fullWidth, (on) =>
              on ? '1 1 0' : '0 1 auto',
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
            disabled={option.disabled}
            aria-label={option['aria-label']}
          >
            {option.label}
          </Segment>
        ))}
        {children}
      </div>
    </SegmentedControlContext>
  );
}

export interface SegmentProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'value' | 'type' | 'children' | 'checked' | 'defaultChecked' | 'name'
> {
  value: string;
  /** A number shown in a small badge after the label, like 12. */
  count?: ReactNode;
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
  // Without `value`, a form reset goes back to `defaultValue`.
  useFormReset(inputRef, context.reset, context.uncontrolled);

  return (
    <label
      className={cx(styles.segment, className)}
      data-checked={checked}
      data-disabled={disabled || undefined}
      style={style}
    >
      <input
        {...props}
        ref={ref}
        className={cx('dmk-visually-hidden', styles.input)}
        type="radio"
        name={context.name}
        value={value}
        checked={checked}
        disabled={disabled}
        // The option's own onChange runs first, and can keep the group as
        // it is with preventDefault().
        onChange={(event) => {
          onChange?.(event);
          if (!event.defaultPrevented) {
            context.select(value, event);
          }
        }}
      />
      <span className={styles.label}>{children}</span>
      {count != null && (
        <>
          {/* A space, so a screen reader says "Open 3", not "Open3". */}{' '}
          <span className={styles.count}>{count}</span>
        </>
      )}
    </label>
  );
}
