import styles from './Button.module.scss';

import { type CSSProperties, type ComponentProps } from 'react';

import { adjustColor } from './theme';
import { type ResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';
export type ButtonSize = 's' | 'm' | 'l';

export interface ButtonProps {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  color?: string;
  size?: ResponsiveValue<ButtonSize>;
  style?: CSSProperties;
}

export const Button = withAs<ButtonProps, 'button'>(
  ({
    as: Component = 'button',
    variant = 'contained',
    intent = 'none',
    className,
    color,
    style,
    size,
    ...props
  }) => {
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
}: ComponentProps<typeof Button> = {}) {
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
