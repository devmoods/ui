import { cx, withAs } from './utils';

// Each value is a `dmk-text-*` class in text.scss. Text.spec.tsx checks that
// they all exist.
export const TEXT_VARIANTS = [
  'large-title',
  'title1',
  'title2',
  'title3',
  'headline',
  'body',
  'callout',
  'subhead',
  'footnote',
  'caption1',
  'caption2',
] as const;

export type TextVariant = (typeof TEXT_VARIANTS)[number];

export const TEXT_WEIGHTS = [
  'thin',
  'normal',
  'semibold',
  'bold',
  300,
  400,
  500,
  600,
  700,
  900,
] as const;

export type TextWeight = (typeof TEXT_WEIGHTS)[number];

export interface TextProps {
  /** Size and line height. Without it, they come from the parent. */
  variant?: TextVariant;
  weight?: TextWeight;
  /** Gray text for what matters less. */
  muted?: boolean;
  /** Red text for errors and problems. Wins over `muted`. */
  danger?: boolean;
}

/**
 * Text in one of the theme's sizes. The look and the element are separate:
 * `<Text as="h2" variant="title3">`.
 */
export const Text = withAs<TextProps, 'p'>(function Text({
  as: Component = 'p',
  className,
  variant,
  weight,
  muted = false,
  danger = false,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(
        variant && `dmk-text-${variant}`,
        weight && `dmk-text-${weight}`,
        muted && !danger && 'dmk-text-muted',
        danger && 'dmk-text-danger',
        className,
      )}
    />
  );
});
