import * as React from 'react';

import styles from './Rating.module.scss';

export interface RatingProps {
  value?: number;
  onChange?: (e: { target: { name?: string; value: number } }) => void;
  name?: string;
  max?: number;
}

export function Rating({ value, name, onChange, max = 5 }: RatingProps) {
  const handleChange: React.ChangeEventHandler<HTMLInputElement> = e => {
    onChange?.({
      target: {
        name,
        value: parseInt(e.target.value, 10)
      }
    });
  };

  return (
    <div className={styles.rating}>
      {Array.from({ length: max + 1 }).map((_, i) => (
        <React.Fragment key={i}>
          <label htmlFor={`${name}-${i}`} data-none={i === 0}>
            ★
          </label>
          <input
            type="radio"
            checked={typeof value === 'undefined' ? undefined : value === i}
            id={`${name}-${i}`}
            name={name}
            value={i}
            onChange={onChange ? handleChange : undefined}
          />
        </React.Fragment>
      ))}
    </div>
  );
}
