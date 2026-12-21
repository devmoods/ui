import styles from './Layout.module.scss';

import { type CSSProperties, type HTMLProps } from 'react';

import { responsiveCss } from './responsiveCss';
import { type Spacing, useTokens } from './theme';
import { type ResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';

export const FLEX_ALIGN = [
  'flex-start',
  'flex-end',
  'center',
  'stretch',
  'start',
  'end',
  'baseline',
] as const;

export type FlexAlign = (typeof FLEX_ALIGN)[number];

export const FLEX_JUSTIFY = [
  'flex-start',
  'flex-end',
  'space-around',
  'space-between',
  'space-evenly',
  'center',
] as const;

export type FlexJustify = (typeof FLEX_JUSTIFY)[number];

type Display =
  | 'flex'
  | 'grid'
  | 'block'
  | 'inline-flex'
  | 'inline-block'
  | 'none';

export type ResponsiveSpacingValue = ResponsiveValue<Spacing>;

export interface LayoutProps {
  display?: ResponsiveValue<Display>;
  spacing?: ResponsiveSpacingValue;
  justifyContent?: ResponsiveValue<FlexJustify>;
  alignItems?: ResponsiveValue<FlexAlign>;
  alignSelf?: ResponsiveValue<FlexAlign>;
  paddingY?: ResponsiveSpacingValue;
  paddingX?: ResponsiveSpacingValue;
  padding?: ResponsiveSpacingValue;
  paddingTop?: ResponsiveSpacingValue;
  paddingBottom?: ResponsiveSpacingValue;
  paddingLeft?: ResponsiveSpacingValue;
  paddingRight?: ResponsiveSpacingValue;
  marginY?: ResponsiveSpacingValue;
  marginX?: ResponsiveSpacingValue;
  margin?: ResponsiveSpacingValue;
  marginTop?: ResponsiveSpacingValue;
  marginBottom?: ResponsiveSpacingValue;
  marginLeft?: ResponsiveSpacingValue;
  marginRight?: ResponsiveSpacingValue;
}

export interface SpacerProps extends Omit<HTMLProps<HTMLDivElement>, 'height'> {
  height?: ResponsiveValue<number | Spacing>;
  horizontal?: ResponsiveValue<boolean>;
}

export function Spacer({
  height = 'm',
  horizontal = false,
  style,
  ...props
}: SpacerProps) {
  const tokens = useTokens();
  const size = (value: number | Spacing) =>
    typeof value === 'number' ? value : tokens.spacing[value].valueOf();

  if (!Array.isArray(horizontal)) {
    return (
      <div
        {...props}
        style={{
          flexGrow: 0,
          flexShrink: 0,
          [horizontal ? 'width' : 'height']: responsiveCss(height, size),
          ...style,
        }}
      />
    );
  }

  // The direction changes with the screen size, so both sizes do.
  const sizes = horizontal.map((isHorizontal, i) => ({
    isHorizontal,
    size: size(Array.isArray(height) ? height[i] : height),
  })) as ResponsiveValue<{ isHorizontal: boolean; size: string | number }>;

  return (
    <div
      {...props}
      style={{
        flexGrow: 0,
        flexShrink: 0,
        width: responsiveCss(sizes, (s) => (s.isHorizontal ? s.size : 'auto')),
        height: responsiveCss(sizes, (s) => (s.isHorizontal ? 'auto' : s.size)),
        ...style,
      }}
    />
  );
}

function useLayoutStyles(props: LayoutProps) {
  const tokens = useTokens();
  const {
    display,
    alignItems,
    alignSelf,
    justifyContent,
    paddingLeft,
    paddingRight,
    paddingTop,
    paddingBottom,
    paddingX,
    paddingY,
    padding,
    marginLeft,
    marginRight,
    marginTop,
    marginBottom,
    marginX,
    marginY,
    margin,
    ...rest
  } = props;

  // Responsive values become CSS, so they are right in the server HTML too.
  const css = <T,>(
    value: ResponsiveValue<T> | undefined,
    toCss: (value: T) => string | number,
  ) => (value == null ? undefined : responsiveCss(value, toCss));

  const space = (value: ResponsiveSpacingValue | undefined) =>
    css(value, (x) =>
      typeof x === 'number' ? x : tokens.spacing[x].valueOf(),
    );

  const keyword = (value: ResponsiveValue<string> | undefined) =>
    css(value, (x) => x);

  const displayValue = keyword(display);
  const justifyContentValue = keyword(justifyContent);
  const alignItemsValue = keyword(alignItems);
  const alignSelfValue = keyword(alignSelf);

  const paddingLeftValue = space(paddingLeft);
  const paddingRightValue = space(paddingRight);
  const paddingTopValue = space(paddingTop);
  const paddingBottomValue = space(paddingBottom);
  const paddingXValue = space(paddingX);
  const paddingYValue = space(paddingY);
  const paddingValue = space(padding);

  const marginLeftValue = space(marginLeft);
  const marginRightValue = space(marginRight);
  const marginTopValue = space(marginTop);
  const marginBottomValue = space(marginBottom);
  const marginXValue = space(marginX);
  const marginYValue = space(marginY);
  const marginValue = space(margin);

  // The shorthand is written as the four sides, so the side props below win
  // over it, also when only the shorthand changes on a rerender.
  const style: CSSProperties = {};

  if (paddingValue != null) {
    style.paddingTop = paddingValue;
    style.paddingRight = paddingValue;
    style.paddingBottom = paddingValue;
    style.paddingLeft = paddingValue;
  }

  if (paddingXValue != null) {
    style.paddingLeft = paddingXValue;
    style.paddingRight = paddingXValue;
  }

  if (paddingYValue != null) {
    style.paddingTop = paddingYValue;
    style.paddingBottom = paddingYValue;
  }

  if (paddingLeftValue != null) {
    style.paddingLeft = paddingLeftValue;
  }

  if (paddingRightValue != null) {
    style.paddingRight = paddingRightValue;
  }

  if (paddingTopValue != null) {
    style.paddingTop = paddingTopValue;
  }

  if (paddingBottomValue != null) {
    style.paddingBottom = paddingBottomValue;
  }

  if (marginValue != null) {
    style.marginTop = marginValue;
    style.marginRight = marginValue;
    style.marginBottom = marginValue;
    style.marginLeft = marginValue;
  }

  if (marginXValue != null) {
    style.marginLeft = marginXValue;
    style.marginRight = marginXValue;
  }

  if (marginYValue != null) {
    style.marginTop = marginYValue;
    style.marginBottom = marginYValue;
  }

  if (marginLeftValue != null) {
    style.marginLeft = marginLeftValue;
  }

  if (marginRightValue != null) {
    style.marginRight = marginRightValue;
  }

  if (marginTopValue != null) {
    style.marginTop = marginTopValue;
  }

  if (marginBottomValue != null) {
    style.marginBottom = marginBottomValue;
  }

  if (displayValue != null) {
    style.display = displayValue;
  }

  if (justifyContentValue != null) {
    style.justifyContent = justifyContentValue;
  }

  if (alignItemsValue != null) {
    style.alignItems = alignItemsValue;
  }

  if (alignSelfValue != null) {
    style.alignSelf = alignSelfValue;
  }

  return [style, rest] as const;
}

export interface StackProps extends LayoutProps {
  horizontal?: ResponsiveValue<boolean>;
  wrap?: ResponsiveValue<boolean>;
  /**
   * Only as wide as the content, not the full width. Use it for a row inside
   * a row, like a group of buttons in a toolbar.
   */
  inline?: ResponsiveValue<boolean>;
}

/**
 * Stack
 */
export const Stack = withAs<StackProps, 'div'>(function Stack({
  as: Component = 'div',
  spacing = 'm',
  justifyContent = 'flex-start',
  alignItems = 'stretch',
  horizontal = false,
  wrap = false,
  inline = false,
  ...props
}) {
  const [layoutStyles, rest] = useLayoutStyles({
    alignItems,
    justifyContent,
    ...props,
  });

  // A single value is a class. A responsive one is CSS that changes with
  // the screen size, so it is right in the server HTML too.
  const style: CSSProperties = { ...layoutStyles };

  if (Array.isArray(horizontal)) {
    style.flexDirection = responsiveCss(horizontal, (x) =>
      x ? 'row' : 'column',
    ) as CSSProperties['flexDirection'];
  }

  if (Array.isArray(wrap)) {
    style.flexWrap = responsiveCss(wrap, (x) =>
      x ? 'wrap' : 'nowrap',
    ) as CSSProperties['flexWrap'];
  }

  if (Array.isArray(inline)) {
    style.width = responsiveCss(inline, (x) => (x ? 'fit-content' : '100%'));
  }

  // A spacing token is a class. Numbers and responsive values are CSS.
  if (spacing != null && typeof spacing !== 'string') {
    style.gap = responsiveCss(spacing, (x) =>
      typeof x === 'number' ? x : `var(--spacing-${x})`,
    );
  }

  return (
    <Component
      {...rest}
      className={cx(
        horizontal === true ? styles.hstack : styles.vstack,
        wrap === true && styles.wrap,
        inline === true && styles.inline,
        props.className,
        typeof spacing === 'string' && styles[`stack--spacing-${spacing}`],
      )}
      style={{
        ...style,
        ...props.style,
      }}
    />
  );
});
