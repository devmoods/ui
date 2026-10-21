import styles from './Button.module.scss';

import { type CSSProperties, type ComponentProps } from 'react';

import { CircularProgress } from './CircularProgress';
import { responsiveCss } from './responsiveCss';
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
  isPending?: boolean;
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
    isPending,
    disabled,
    children,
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
        data-state={isPending ? 'pending' : 'initial'}
        type={Component === 'button' ? 'button' : undefined}
        onTouchStart={onTouchStart}
        {...props}
        {...styleProps}
        disabled={disabled || isPending}
      >
        <span className={styles.content}>{children}</span>
        {isPending && (
          <span className={styles.spinner}>
            <CircularProgress size={22} thickness={2} aria-hidden />
          </span>
        )}
      </Component>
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
      // A responsive size is CSS, so it is right in the server HTML too.
      ...(Array.isArray(size) && {
        ['--Button-padding' as any]: responsiveCss(
          size,
          (x) => `var(--Button-padding-${x})`,
        ),
        ['--Button-height' as any]: responsiveCss(
          size,
          (x) => `var(--Button-height-${x})`,
        ),
      }),
      ...style,
    },
    className: cx(
      styles.root,
      styles[variant],
      styles[`intent-${intent}`],
      !Array.isArray(size) && styles[`size-${size}`],
      className,
    ),
  };
}
