import cx from 'classnames';
import React, { ComponentProps, HTMLProps, forwardRef } from 'react';

import styles from './Button.module.css';
import { adjustColor } from './theme';
import { forwardRefWithAs } from './utils';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';

export interface ButtonProps {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  rounded?: boolean;
  color?: string;
  as?: any;
  to?: string;
}

export const Button = forwardRefWithAs<ButtonProps, 'button'>(
  (
    {
      as: Component = 'button',
      variant = 'contained',
      intent = 'none',
      className,
      color,
      style,
      ...props
    },
    ref
  ) => {
    const styleProps = useButtonStyles({
      variant,
      intent,
      color,
      className,
      style
    });

    // :active on iOS
    const onTouchStart = () => {};

    return (
      <Component
        ref={ref}
        type={Component === 'button' ? 'button' : undefined}
        onTouchStart={onTouchStart}
        {...props}
        {...styleProps}
      />
    );
  }
);

export function useButtonStyles({
  variant = 'contained',
  intent = 'none',
  color,
  style,
  className
}: ComponentProps<typeof Button> = {}) {
  return {
    style: {
      ...(color && {
        ['--Button-color' as any]: color,
        ['--Button-hoverColor' as any]: adjustColor(color, 20)
      }),
      ...style
    },
    className: cx(
      styles.root,
      styles[variant],
      styles[`intent-${intent}`],
      className
    )
  };
}
