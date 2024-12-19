import styles from './Rating.module.scss';

import {
  type ChangeEventHandler,
  Fragment,
  useState,
  useCallback,
} from 'react';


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
  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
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
      <div className={styles.rating} role="group" aria-disabled={disabled}>
        {Array.from({ length: max + 1 }).map((_, i) => (
          <Fragment key={i}>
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
  const onChange = useCallback((e: any) => setValue(e.target.value), []);
  return {
    value,
    onChange,
  };
}
