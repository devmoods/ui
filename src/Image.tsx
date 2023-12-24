import * as React from 'react';

import styles from './Image.module.scss';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, forwardRefWithAs } from './utils';

export type ImageFit = React.CSSProperties['objectFit'];

export interface ImageProps
  extends React.DetailedHTMLProps<
    React.HTMLAttributes<HTMLImageElement>,
    HTMLImageElement
  > {
  src: string;
  fallback?: string;
  alt?: string;
  fit?: ImageFit;
}

export function Image({
  alt,
  className,
  fallback,
  onError,
  onLoad,
  fit = 'none',
  ...props
}: ImageProps) {
  const ref = React.useRef<HTMLImageElement>(null);

  const [isFallbackInUse, setFallbackInUse] = React.useState(false);

  const setLoaded = () => {
    ref.current?.setAttribute('data-state', 'loaded');
    setFallbackInUse(false);
  };

  useSafeLayoutEffect(() => {
    if (ref.current?.complete) {
      setLoaded();
    }
  }, []);

  const handleOnLoad: React.UIEventHandler<HTMLImageElement> = (event) => {
    onLoad?.(event);
    setLoaded();
  };

  const handleError: React.UIEventHandler<HTMLImageElement> = (event) => {
    onError?.(event);

    if (!isFallbackInUse && !!fallback) {
      event.currentTarget.src = fallback;
      setFallbackInUse(true);
    }

    ref.current?.setAttribute('data-state', 'error');
  };

  return (
    <img
      ref={ref}
      alt={alt}
      className={cx(styles.image, className)}
      onLoad={handleOnLoad}
      onError={handleError}
      data-fit={fit}
      {...props}
    />
  );
}

export interface ImageContainerProps {}

export const ImageContainer = forwardRefWithAs<ImageContainerProps, 'div'>(
  ({ as: Component = 'div', ...props }, ref) => {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.imageContainer, props.className)}
      />
    );
  },
);
