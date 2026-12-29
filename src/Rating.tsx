import styles from './Rating.module.scss';

import {
  type ChangeEventHandler,
  type ComponentPropsWithRef,
  Fragment,
  useState,
  useCallback,
  useId,
  useRef,
} from 'react';

import { watchRadioClick } from './checkedChange';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx } from './utils';

export interface RatingProps extends Omit<
  ComponentPropsWithRef<'div'>,
  'onChange' | 'defaultValue' | 'children'
> {
  /** The number of stars. Makes the rating controlled. */
  value?: number;
  /** The first number of stars when `value` is not set. */
  defaultValue?: number;
  onChange?: (e: { target: { name?: string; value: number } }) => void;
  name?: string;
  max?: number;
  labels?: string[];
  showLabel?: boolean;
  disabled?: boolean;
}

export function Rating({
  value: valueProp,
  defaultValue = 0,
  name,
  labels = [],
  onChange,
  max = 5,
  showLabel = false,
  disabled,
  className,
  ...props
}: RatingProps) {
  const t = useText();
  // Ids from useId, so two ratings with the same or no name do not share
  // labels. The radios need a shared name to work as one group.
  const id = useId();
  const groupName = name ?? id;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  // Whole stars only, so a `max` like 3.5 shows 3 stars.
  const starCount = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
  // The checked star: the nearest whole star from 0 to `starCount`, so a
  // value like 3.5 or one over `max` still checks one radio. NaN is no
  // rating.
  const toStar = (raw: number) =>
    Number.isNaN(raw) ? 0 : Math.min(starCount, Math.max(0, Math.round(raw)));
  const value = toStar(valueProp ?? uncontrolledValue);

  // A form reset checks the radios that are checked by default. Those are
  // the controlled value, or `defaultValue`. React only sets them on mount.
  const resetStar = valueProp === undefined ? toStar(defaultValue) : value;
  const ratingRef = useRef<HTMLDivElement>(null);
  useSafeLayoutEffect(() => {
    for (const radio of ratingRef.current!.querySelectorAll('input')) {
      radio.defaultChecked = radio.value === String(resetStar);
    }
  }, [resetStar, starCount]);

  // Without `value`, a form reset goes back to `defaultValue`.
  const noneRef = useRef<HTMLInputElement>(null);
  useFormReset(
    noneRef,
    () => setUncontrolledValue(defaultValue),
    valueProp === undefined,
  );

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    if (e.nativeEvent.defaultPrevented) {
      return;
    }
    const newValue = parseInt(e.target.value, 10);
    setUncontrolledValue(newValue);
    onChange?.({
      target: {
        name,
        value: newValue,
      },
    });
  };

  const label = value > 0 ? labels[value - 1] : '';

  // The visible label is a star, so screen readers need a name that says
  // which star it is.
  const starName = (i: number) => {
    if (i === 0) {
      return t('rating.none');
    }
    const stars = t('rating.stars', { count: i });
    return labels[i - 1] ? `${stars}, ${labels[i - 1]}` : stars;
  };

  return (
    // The group takes a name with aria-label or aria-labelledby, like
    // "How was your stay?". Other HTML props go here too.
    <div
      role="group"
      aria-disabled={disabled || undefined}
      {...props}
      onClickCapture={(event) => {
        if (valueProp !== undefined) {
          watchRadioClick(event, ratingRef.current);
        }
        props.onClickCapture?.(event);
      }}
      className={cx(styles.container, className)}
    >
      <div
        ref={ratingRef}
        className={styles.rating}
        data-disabled={disabled || undefined}
      >
        {Array.from({ length: starCount + 1 }, (_, star) => star).map((i) => (
          <Fragment key={i}>
            <label aria-hidden htmlFor={`${id}-${i}`} data-none={i === 0}>
              ★
            </label>
            <input
              ref={i === 0 ? noneRef : undefined}
              type="radio"
              checked={value === i}
              id={`${id}-${i}`}
              name={groupName}
              aria-label={starName(i)}
              // The first visible star draws the focus ring for zero.
              tabIndex={starCount === 0 ? -1 : undefined}
              value={i}
              onChange={handleChange}
              disabled={disabled}
            />
          </Fragment>
        ))}
      </div>
      {label && showLabel && (
        <div className={styles.textLabel} key={label}>
          {label}
        </div>
      )}
    </div>
  );
}

export function useRatingState(
  initialValue = 0,
): Pick<RatingProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback(
    (e: { target: { value: number } }) => setValue(e.target.value),
    [],
  );
  return {
    value,
    onChange,
  };
}
