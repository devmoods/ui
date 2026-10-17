import styles from './Skeleton.module.scss';

import { type CSSProperties } from 'react';

import { cx, withAs } from './utils';

export type SkeletonVariant = 'text' | 'rect' | 'circle';

export interface SkeletonProps {
  variant?: SkeletonVariant;
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  animate?: boolean;
}

export const Skeleton = withAs<SkeletonProps, 'div'>(function Skeleton({
  as: Component = 'div',
  ref,
  variant = 'text',
  width,
  height,
  animate = true,
  className,
  style,
  ...props
}) {
  return (
    <Component
      ref={ref}
      aria-hidden
      data-variant={variant}
      {...props}
      className={cx(styles.skeleton, animate && 'dmk-animate-pulse', className)}
      style={{ width, height, ...style }}
    />
  );
});

export interface SkeletonTextProps {
  lines?: number;
  animate?: boolean;
}

export const SkeletonText = withAs<SkeletonTextProps, 'div'>(
  function SkeletonText({
    as: Component = 'div',
    ref,
    lines = 3,
    animate = true,
    className,
    ...props
  }) {
    return (
      <Component
        ref={ref}
        aria-hidden
        {...props}
        className={cx(styles.text, animate && 'dmk-animate-pulse', className)}
      >
        {Array.from({ length: lines }, (_, index) => (
          <Skeleton
            key={index}
            animate={false}
            width={index > 0 && index === lines - 1 ? '60%' : '100%'}
          />
        ))}
      </Component>
    );
  },
);
