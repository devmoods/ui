import { type CSSProperties, type HTMLProps } from 'react';

import styles from './Layout.module.scss';
import { type Spacing, useTokens } from './theme';
import {
  type ResponsiveValue,
  useResponsiveValues,
} from './useResponsiveValue';
import { cx, forwardRefWithAs } from './utils';

export const FLEX_ALIGN = [
  'flex-start',
  'flex-end',
  'center',
  'stretch',
  'start',
  'end',
] as const;

type FlexAlign = (typeof FLEX_ALIGN)[number];

export const FLEX_JUSTIFY = [
  'flex-start',
  'flex-end',
  'space-around',
  'space-between',
  'space-evenly',
  'center',
] as const;

type FlexJustify = (typeof FLEX_JUSTIFY)[number];

type Display =
  | 'flex'
  | 'grid'
  | 'block'
  | 'inline-flex'
  | 'inline-block'
  | 'none';

type ResponsiveSpacingValue = ResponsiveValue<Spacing>;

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

export function Spacer({ height = 'm', horizontal = false }: SpacerProps) {
  const [heightValue, horizontalValue] = useResponsiveValues([
    height,
    horizontal,
  ]);

  const tokens = useTokens();
  const property = horizontalValue ? 'width' : 'height';

  return (
    <div
      style={{
        flexGrow: 0,
        flexShrink: 0,
        [property]:
          typeof heightValue === 'number'
            ? heightValue
            : tokens.spacing[heightValue].valueOf(),
      }}
    />
  );
}

function useLayoutStyles(props: LayoutProps) {
  const tokens = useTokens();
  const {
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

  const [justifyContentValue, alignItemsValue, alignSelfValue] =
    useResponsiveValues([justifyContent, alignItems, alignSelf]);

  const [
    paddingLeftValue,
    paddingRightValue,
    paddingTopValue,
    paddingBottomValue,
    paddingXValue,
    paddingYValue,
    paddingValue,
  ] = useResponsiveValues([
    paddingLeft,
    paddingRight,
    paddingTop,
    paddingBottom,
    paddingX,
    paddingY,
    padding,
  ]).map((x) => (typeof x === 'number' || x == null ? x : tokens.spacing[x]));

  const [
    marginLeftValue,
    marginRightValue,
    marginTopValue,
    marginBottomValue,
    marginXValue,
    marginYValue,
    marginValue,
  ] = useResponsiveValues([
    marginLeft,
    marginRight,
    marginTop,
    marginBottom,
    marginX,
    marginY,
    margin,
  ]).map((x) => (typeof x === 'number' || x == null ? x : tokens.spacing[x]));

  const style: CSSProperties = {};

  if (paddingXValue != null) {
    style.paddingLeft = paddingXValue.valueOf();
    style.paddingRight = paddingXValue.valueOf();
  }

  if (paddingYValue != null) {
    style.paddingTop = paddingYValue.valueOf();
    style.paddingBottom = paddingYValue.valueOf();
  }

  if (paddingLeftValue != null) {
    style.paddingLeft = paddingLeftValue.valueOf();
  }

  if (paddingRightValue != null) {
    style.paddingRight = paddingRightValue.valueOf();
  }

  if (paddingTopValue != null) {
    style.paddingTop = paddingTopValue.valueOf();
  }

  if (paddingBottomValue != null) {
    style.paddingBottom = paddingBottomValue.valueOf();
  }

  if (paddingValue != null) {
    style.padding = paddingValue.valueOf();
  }

  if (marginXValue != null) {
    style.marginLeft = marginXValue.valueOf();
    style.marginRight = marginXValue.valueOf();
  }

  if (marginYValue != null) {
    style.marginTop = marginTopValue?.valueOf();
    style.marginBottom = marginBottomValue?.valueOf();
  }

  if (marginLeftValue != null) {
    style.marginLeft = marginLeftValue.valueOf();
  }

  if (marginRightValue != null) {
    style.marginRight = marginRightValue.valueOf();
  }

  if (marginTopValue != null) {
    style.marginTop = marginTopValue.valueOf();
  }

  if (marginBottomValue != null) {
    style.marginBottom = marginBottomValue.valueOf();
  }

  if (marginValue != null) {
    style.margin = marginValue.valueOf();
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
}

/**
 * Stack
 */
export const Stack = forwardRefWithAs<StackProps, 'div'>(function Stack(
  {
    as: Component = 'div',
    spacing = 'm',
    justifyContent = 'flex-start',
    alignItems = 'stretch',
    horizontal = false,
    wrap = false,
    ...props
  },
  ref,
) {
  const [horizontalValue, spacingValue, wrapValue] = useResponsiveValues([
    horizontal,
    spacing,
    wrap,
  ]);

  const [layoutStyles, rest] = useLayoutStyles({
    alignItems,
    justifyContent,
    ...props,
  });

  return (
    <Component
      ref={ref}
      {...rest}
      className={cx(
        horizontalValue ? styles.hstack : styles.vstack,
        wrapValue && styles.wrap,
        props.className,
        typeof spacingValue !== 'number' &&
          styles[`stack--spacing-${spacingValue}`],
      )}
      style={{
        ...layoutStyles,
        ...props.style,
      }}
    />
  );
});
