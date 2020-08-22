import cx from 'classnames';
import React, { HTMLProps } from 'react';

import styles from './Form.module.css';

type Props<T> = {
  error?: boolean;
} & HTMLProps<T>;

export function FieldSet({
  error,
  className,
  ...props
}: Props<HTMLFieldSetElement>) {
  return (
    <fieldset
      {...props}
      className={cx(styles.fieldSet, error && styles.hasError, className)}
    />
  );
}

export function HelperText({
  error,
  className,
  ...props
}: Props<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cx(styles.helperText, error && styles.hasError, className)}
    />
  );
}

export function Label({ error, className, ...props }: Props<HTMLLabelElement>) {
  return (
    <label
      {...props}
      className={cx(styles.label, error && styles.hasError, className)}
    />
  );
}

export function Legend({
  error,
  className,
  ...props
}: Props<HTMLLegendElement>) {
  // <legend> can not be flex containers.
  return (
    <div
      {...props}
      className={cx(styles.legend, error && styles.hasError, className)}
    />
  );
}

export function TextErrorMessage({
  className,
  ...props
}: Props<HTMLParagraphElement>) {
  return (
    <p
      {...props}
      className={cx(styles.errorText, styles.textErrorMessage, className)}
    />
  );
}
