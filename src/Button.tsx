import type * as React from 'react';

import styles from './Button.module.scss';
import { adjustColor } from './theme';
import type { ResponsiveValue } from './useResponsiveValue';
import { cx } from './utils';
import { forwardRefWithAs } from './utils';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';
export type ButtonSize = 's' | 'm' | 'l';

export interface ButtonProps {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  color?: string;
  size?: ResponsiveValue<ButtonSize>;
  style?: React.CSSProperties;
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
      size,
      ...props
    },
    ref,
  ) => {
    const styleProps = useButtonStyles({
      variant,
      intent,
      color,
      className,
      style,
      size,
    });

    // :active on iOS
    /* c8 ignore next 1 */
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
  },
);

export function useButtonStyles({
  variant = 'contained',
  intent = 'none',
  color,
  style,
  size = 'm',
  className,
}: React.ComponentProps<typeof Button> = {}) {
  return {
    style: {
      ...(color && {
        ['--Button-color' as any]: color,
        ['--Button-hoverColor' as any]: adjustColor(color, 20),
      }),
      ...style,
    },
    className: cx(
      styles.root,
      styles[variant],
      styles[`intent-${intent}`],
      styles[`size-${size}`],
      className,
    ),
  };
}
