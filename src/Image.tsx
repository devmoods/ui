import styles from './Image.module.scss';

import {
  useRef,
  useState,
  type CSSProperties,
  type UIEventHandler,
  type DetailedHTMLProps,
  type ImgHTMLAttributes,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, useForkedRef, withAs } from './utils';

export type ImageFit = CSSProperties['objectFit'];

export interface ImageProps extends DetailedHTMLProps<
  ImgHTMLAttributes<HTMLImageElement>,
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

  const setFailed = (image: HTMLImageElement) => {
    if (!isFallbackInUse && !!fallback) {
      // With srcset the browser ignores src and tries the failed candidate
      // again. React does not put these back, as the props do not change.
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.src = fallback;
      setFallbackInUse(true);
    }

    image.setAttribute('data-state', 'error');
  };

  // The image can load or fail before hydration, and then React misses the
  // event. A failed image is also `complete`, but has no size. The image is
  // visible by default, so server HTML shows it. Only hide it to fade it in
  // when it is still loading.
  useSafeLayoutEffect(() => {
    const image = ref.current!;
    if (!image.complete) {
      image.setAttribute('data-state', 'loading');
      return;
    }
    if (image.naturalWidth > 0) {
      setLoaded();
    } else {
      setFailed(image);
    }
  }, []);

  const handleOnLoad: UIEventHandler<HTMLImageElement> = (event) => {
    onLoad?.(event);
    setLoaded();
  };

  const handleError: UIEventHandler<HTMLImageElement> = (event) => {
    onError?.(event);
    setFailed(event.currentTarget);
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
