import styles from './Slider.module.scss';

import {
  type HTMLProps,
  useEffect,
  useRef,
  useState,
  type ChangeEventHandler,
} from 'react';

import { cx, useForkedRef } from './utils';

export interface SliderProps extends HTMLProps<HTMLInputElement> {}

export function Slider(props: SliderProps) {
  const {
    value,
    defaultValue,
    min = 0,
    max = 100,
    style,
    onChange,
    ref: userRef,
    ...rest
  } = props;
  // A native range input can capture a touch without matching :active.
  const [touching, setTouching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useForkedRef(userRef, inputRef);

  // Without `value` the slider is uncontrolled. Its value is tracked here
  // too, so the colored track follows it. Like the native input, it starts
  // in the middle when there is no `defaultValue`.
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(
    () => defaultValue ?? (Number(min) + Number(max)) / 2,
  );
  const currentValue = isControlled ? value : uncontrolledValue;

  // The track shows the value of the input. Read it again when that can
  // change without a change event.
  const followInput = (input: HTMLInputElement) => {
    const inputValue = input.value;
    setUncontrolledValue((previous) =>
      String(previous) === inputValue ? previous : inputValue,
    );
  };

  // A new `defaultValue` moves the input too, until the user has moved it.
  // New limits or a new step can move it at any time.
  useEffect(() => {
    if (!isControlled) {
      followInput(inputRef.current!);
    }
  }, [isControlled, defaultValue, min, max, props.step]);

  // A form reset moves the input back to `defaultValue`. The listener is on
  // the document, or the shadow root the input is in, so it follows the
  // input's current form. The check waits until all reset handlers have
  // run, as one of them may cancel it.
  useEffect(() => {
    if (isControlled) {
      return;
    }
    const input = inputRef.current!;
    const timeouts = new Set<ReturnType<typeof setTimeout>>();
    const onReset = (e: Event) => {
      if (e.target !== input.form) {
        return;
      }
      const timeout = setTimeout(() => {
        timeouts.delete(timeout);
        if (!e.defaultPrevented) {
          followInput(input);
        }
      });
      timeouts.add(timeout);
    };
    const root = input.getRootNode();
    root.addEventListener('reset', onReset, true);
    return () => {
      timeouts.forEach(clearTimeout);
      root.removeEventListener('reset', onReset, true);
    };
  }, [isControlled]);

  // The share of the track that is colored. With `min` equal to `max`, or
  // a value outside them, it stays between 0% and 100%.
  const span = Number(max) - Number(min);
  const share = span > 0 ? (Number(currentValue) - Number(min)) / span : 0;
  const percentage = Math.min(100, Math.max(0, share * 100 || 0));

  return (
    <input
      type="range"
      {...rest}
      data-touching={touching || undefined}
      onTouchStart={(event) => {
        rest.onTouchStart?.(event);
        if (!event.defaultPrevented) {
          setTouching(true);
        }
      }}
      onTouchEnd={(event) => {
        setTouching(event.targetTouches.length > 0);
        rest.onTouchEnd?.(event);
      }}
      onTouchCancel={(event) => {
        setTouching(false);
        rest.onTouchCancel?.(event);
      }}
      ref={ref}
      min={min}
      max={max}
      // `defaultValue` stays what the user gave, so a form reset goes back
      // to it, not to the last value.
      {...(isControlled ? { value } : { defaultValue })}
      onChange={(e) => {
        if (!isControlled) {
          setUncontrolledValue(e.currentTarget.value);
        }
        onChange?.(e);
      }}
      style={{ ...style, '--value': `${percentage}%` } as React.CSSProperties}
      className={cx(styles.root, props.className)}
    />
  );
}

export function useSliderState(
  initialValue: number,
): Pick<SliderProps, 'onChange'> & { value: number } {
  const [value, setValue] = useState(initialValue);
  const onChange: ChangeEventHandler<HTMLInputElement> = (e) =>
    setValue(+e.currentTarget.value);

  return { value: Number(value), onChange };
}
