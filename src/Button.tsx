import styles from './Button.module.scss';

import {
  type CSSProperties,
  type ComponentProps,
  type ElementType,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { CircularProgress } from './CircularProgress';
import { useClientOnly } from './ClientOnly';
import { adjustColor } from './color';
import { responsiveCss } from './responsiveCss';
import { type ResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export type ButtonVariant = 'contained' | 'outlined' | 'text';
/** `neutral` is for secondary actions, in the color of the text around it. */
export type ButtonIntent = 'danger' | 'neutral' | 'none';
export type ButtonSize = 's' | 'm' | 'l';

export interface ButtonProps {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  /** The button color for `intent="none"`. Danger and neutral keep theirs. */
  color?: string;
  size?: ResponsiveValue<ButtonSize>;
  style?: CSSProperties;
  /** Also for a link (`as="a"`), which then gets `aria-disabled`. */
  disabled?: boolean;
  /**
   * Shows a spinner, and the button can not be pressed. It keeps focus, so
   * it has `aria-disabled` and not `disabled`. In the server HTML, before
   * hydration, it is `disabled`.
   */
  isPending?: boolean;
  /** An icon in front of the text. */
  startIcon?: ReactNode;
  /** An icon after the text, like an arrow. */
  endIcon?: ReactNode;
  /**
   * A button with only an icon. It is square, and the tap area is at least
   * 44px. Give it a name with `aria-label`. Children, if any, are read by
   * screen readers but not shown.
   */
  icon?: ReactNode;
}

// `icon={compact && <EditIcon />}` gives `false`. That is no icon.
const isIcon = (node: ReactNode) => node != null && typeof node !== 'boolean';

function ButtonIcon({ children }: { children: ReactNode }) {
  return (
    <span className={styles.icon} aria-hidden="true">
      {children}
    </span>
  );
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
    startIcon,
    endIcon,
    icon,
    children,
    ...props
  }) => {
    const iconOnly = isIcon(icon);
    const styleProps = useButtonStyles({
      variant,
      intent,
      color,
      className: cx(iconOnly && styles.iconOnly, className),
      style,
      size,
    });

    if (
      process.env.NODE_ENV !== 'production' &&
      iconOnly &&
      children == null &&
      !props['aria-label'] &&
      !props['aria-labelledby'] &&
      !props.title
    ) {
      // oxlint-disable-next-line no-console
      console.warn(
        'Button: a button with only an icon needs a name. Add an aria-label.',
      );
    }

    // :active on iOS
    /* c8 ignore next 1 */
    const onTouchStart = () => {};

    // Only form controls can be disabled. Other elements, like a link, get
    // aria-disabled, and their clicks do nothing. A link has no href then,
    // so it does not work without JavaScript or from the context menu
    // either. A component gets `disabled` too, as it may render a button.
    //
    // A pending button is not disabled, only aria-disabled. A disabled
    // button loses focus, and focus would fall to the body while the user
    // waits. Its clicks do nothing, also from Enter and Space, and a submit
    // button does not submit the form. Before hydration React has not added
    // that guard, so a pending button in the server HTML is disabled.
    const isHydrated = useClientOnly();
    const isDisabled = !!(disabled || isPending);
    const isElement = typeof Component === 'string';
    const canBeDisabled = Component === 'button' || Component === 'input';
    const isLink = (Component as ElementType) === 'a';
    const isNativeDisabled =
      !!(disabled || (isPending && !isHydrated)) &&
      (canBeDisabled || !isElement);
    // In the capture phase, so the user's onClickCapture does not run.
    const block = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    // A component may render a link, where `disabled` does nothing, so it
    // gets the guard too.
    const disabledProps =
      isDisabled && !(isNativeDisabled && canBeDisabled)
        ? {
            'aria-disabled': true,
            onClick: block,
            onClickCapture: block,
            onAuxClick: block,
            onAuxClickCapture: block,
            ...(isLink && {
              href: undefined,
              role: props.role ?? 'link',
              tabIndex: props.tabIndex ?? 0,
            }),
          }
        : {};

    return (
      <Component
        data-state={isPending ? 'pending' : 'initial'}
        type={Component === 'button' ? 'button' : undefined}
        onTouchStart={onTouchStart}
        {...props}
        {...styleProps}
        disabled={canBeDisabled || !isElement ? isNativeDisabled : undefined}
        {...disabledProps}
      >
        <span className={styles.content}>
          {iconOnly ? (
            <>
              <ButtonIcon>{icon}</ButtonIcon>
              {children != null && (
                <VisuallyHidden as="span">{children}</VisuallyHidden>
              )}
            </>
          ) : (
            <>
              {isIcon(startIcon) && <ButtonIcon>{startIcon}</ButtonIcon>}
              {children}
              {isIcon(endIcon) && <ButtonIcon>{endIcon}</ButtonIcon>}
            </>
          )}
        </span>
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
        ['--Button-color' as string]: color,
        ['--Button-hoverColor' as string]: adjustColor(color, 20),
        ['--Button-activeColor' as string]: adjustColor(color, -20),
      }),
      // A responsive size is CSS, so it is right in the server HTML too.
      ...(Array.isArray(size) && {
        ['--Button-padding' as string]: responsiveCss(
          size,
          (x) => `var(--Button-padding-${x})`,
        ),
        ['--Button-height' as string]: responsiveCss(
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
      Array.isArray(size) ? styles.responsive : styles[`size-${size}`],
      className,
    ),
  };
}
