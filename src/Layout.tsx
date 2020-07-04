import React, { HTMLProps, CSSProperties } from 'react';
import { cx } from './utils';
import styles from './Layout.module.css';
import { ResponsiveValue, useResponsiveValues } from './useResponsiveValue';

type FlexJustify =
  | 'flex-start'
  | 'flex-end'
  | 'space-around'
  | 'space-between'
  | 'space-evenly'
  | 'center';

type FlexAlign = 'flex-start' | 'flex-end' | 'center' | 'stretch';

type LayoutProps = {
  as?: any;
  display?: 'flex' | 'block' | 'inline-flex' | 'inline-block' | 'none';
  spacing?: number;
  justifyContent?: FlexJustify;
  alignItems?: FlexAlign;
  paddingY?: number;
  paddingX?: number;
  padding?: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
};

export function Spacer({ height = 32 }: { height?: number }) {
  return <div style={{ height }} />;
}

function padding({
  paddingLeft,
  paddingRight,
  paddingTop,
  paddingBottom,
  paddingX,
  paddingY,
  padding,
  ...rest
}: LayoutProps) {
  const style: CSSProperties = {};

  if (paddingX != null) {
    style.paddingLeft = paddingX;
    style.paddingRight = paddingX;
  }

  if (paddingY != null) {
    style.paddingTop = paddingY;
    style.paddingBottom = paddingY;
  }

  if (padding != null) {
    style.padding = padding;
  }

  return {
    style,
    rest
  };
}

type StackProps = {
  horizontal?: ResponsiveValue<boolean>;
} & HTMLProps<any> &
  LayoutProps;

/**
 * Stack
 */
export function Stack({
  spacing = 8,
  justifyContent = 'flex-start',
  alignItems = 'stretch',
  horizontal = false,
  ...props
}: StackProps) {
  const [horizontalValue] = useResponsiveValues([horizontal]);

  return (
    <Box
      {...props}
      className={cx(
        horizontalValue ? styles.hstack : styles.vstack,
        props.className
      )}
      style={{
        justifyContent,
        alignItems,
        ['--spacing' as any]: `${spacing}px`,
        ...props.style
      }}
    />
  );
}

/**
 * Box
 */
export function Box({
  as: Component = 'div',
  ...props
}: HTMLProps<any> & LayoutProps) {
  const { style, rest } = padding(props);

  return (
    <Component
      {...rest}
      className={cx(styles.box, props.className)}
      style={{
        ...style,
        display: props.display,
        ...props.style
      }}
    />
  );
}
