import * as React from 'react';

import styles from './Rating.module.scss';

export interface RatingProps {
  value?: number;
  onChange?: (e: { target: { name?: string; value: number } }) => void;
  name?: string;
  max?: number;
  labels?: string[];
  showLabel?: boolean;
  disabled?: boolean;
}

export function Rating({
  value,
  name,
  labels = [],
  onChange,
  max = 5,
  showLabel = false,
  disabled,
}: RatingProps) {
  const handleChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    onChange?.({
      target: {
        name,
        value: parseInt(e.target.value, 10),
      },
    });
  };

  const label = typeof value === 'number' && value > 0 ? labels[value - 1] : '';

  return (
    <div className={styles.container}>
      <div className={styles.rating} role="group" data-disabled={disabled}>
        {Array.from({ length: max + 1 }).map((_, i) => (
          <React.Fragment key={i}>
            <label htmlFor={`${name}-${i}`} data-none={i === 0}>
              ★
            </label>
            <input
              type="radio"
              checked={value === i}
              id={`${name}-${i}`}
              name={name}
              value={i}
              onChange={handleChange}
              disabled={disabled}
            />
          </React.Fragment>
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
  const [value, setValue] = React.useState(initialValue);
  const onChange = React.useCallback((e: any) => setValue(e.target.value), []);
  return {
    value,
    onChange,
  };
}
