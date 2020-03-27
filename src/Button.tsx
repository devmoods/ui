import React, { HTMLProps, forwardRef } from 'react';
import cx from 'classnames';
import styles from './Button.module.css';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';

type Props = HTMLProps<any> & {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  as?: any;
  to?: string;
};

export const Button = forwardRef<any, Props>(
  (
    {
      as: Component = 'button',
      variant = 'contained',
      intent = 'none',
      className,
      style,
      ...props
    },
    ref
  ) => {
    const styleProps = useButtonStyles({
      variant,
      intent,
      className,
      style
    });

    return (
      <Component
        ref={ref}
        type={Component === 'button' ? 'button' : undefined}
        {...props}
        {...styleProps}
      />
    );
  }
);

export function useButtonStyles({
  variant = 'contained',
  intent = 'none',
  style,
  className
}: Props = {}) {
  return {
    style,
    className: cx(
      styles.root,
      styles[variant],
      styles[`intent-${intent}`],
      className
    )
  };
}
