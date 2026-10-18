import styles from './Image.module.scss';

import {
  useRef,
  useState,
  type CSSProperties,
  type UIEventHandler,
  type DetailedHTMLProps,
  type HTMLAttributes,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, useForkedRef, withAs } from './utils';

export type ImageFit = CSSProperties['objectFit'];

export interface ImageProps extends DetailedHTMLProps<
  HTMLAttributes<HTMLImageElement>,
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
  ref: userRef,
  ...props
}: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const forkedRef = useForkedRef(userRef, ref);

  const [isFallbackInUse, setFallbackInUse] = useState(false);

  const setLoaded = () => {
    ref.current?.setAttribute('data-state', 'loaded');
    setFallbackInUse(false);
  };

  useSafeLayoutEffect(() => {
    if (ref.current?.complete) {
      setLoaded();
    }
  }, []);

  const handleOnLoad: UIEventHandler<HTMLImageElement> = (event) => {
    onLoad?.(event);
    setLoaded();
  };

  const handleError: UIEventHandler<HTMLImageElement> = (event) => {
    onError?.(event);

    if (!isFallbackInUse && !!fallback) {
      event.currentTarget.src = fallback;
      setFallbackInUse(true);
    }

    ref.current?.setAttribute('data-state', 'error');
  };

  return (
    <img
      {...props}
      ref={forkedRef}
      alt={alt}
      className={cx(styles.image, className)}
      onLoad={handleOnLoad}
      onError={handleError}
      data-fit={fit}
    />
  );
}

export interface ImageContainerProps {}

export const ImageContainer = withAs<ImageContainerProps, 'div'>(
  function ImageContainer({ as: Component = 'div', ...props }) {
    return (
      <Component
        {...props}
        className={cx(styles.imageContainer, props.className)}
      />
    );
  },
);
