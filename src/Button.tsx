import React, { HTMLProps, forwardRef } from 'react';
import cx from 'classnames';
import styles from './Button.module.css';
import { adjustColor } from './theme';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';

type Props = HTMLProps<any> & {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  rounded?: boolean;
  color?: string;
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
  color,
  style,
  className
}: Props = {}) {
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
