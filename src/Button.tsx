import styles from './Button.module.scss';

import { type CSSProperties, type ComponentProps, type TouchEventHandler } from 'react';

import { CircularProgress } from './CircularProgress';
import { adjustColor } from './theme';
import { type ResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
export type ButtonIntent = 'danger' | 'none';
export type ButtonSize = 's' | 'm' | 'l';

// Empty handler for iOS :active support - stable reference to avoid re-renders
const noop: TouchEventHandler = () => {};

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

    return (
      <Component
        data-state={isPending ? 'pending' : 'initial'}
        type={Component === 'button' ? 'button' : undefined}
        // Empty handler for iOS :active pseudo-class support
        onTouchStart={noop}
        {...props}
        {...styleProps}
        disabled={disabled || isPending}
      >
        <span className={styles.content}>{children}</span>
        {isPending && (
          <span className={styles.spinner}>
            <CircularProgress size={22} thickness={2} />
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
