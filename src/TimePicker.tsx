import { type ComponentProps, useMemo } from 'react';

import { Input } from './Input';

export interface TimePickerProps extends Omit<
  ComponentProps<typeof Input>,
  'type' | 'value' | 'onChange'
> {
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
}

/**
 * Accessible time picker built on top of the native `input[type="time"]`.
 *
 * It composes the design system `Input` component, so it inherits labels,
 * error display and hints while using the browser's built-in time selection
 * UI for great accessibility and localization.
 */
export function TimePicker({
  value,
  onChange,
  step = 60,
  min,
  max,
  ...props
}: TimePickerProps) {
  const normalizedValue = useMemo(() => value ?? '', [value]);

  return (
    <Input
      {...props}
      type="time"
      value={normalizedValue}
      onChange={(event) => {
        const next = event.currentTarget.value;
        onChange?.(next === '' ? null : next);
      }}
      step={step}
      min={min}
      max={max}
    />
  );
}
