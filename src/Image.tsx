import styles from './Image.module.scss';

import {
  useRef,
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
  /**
   * How the photo fills a box with a fixed size, like `object-fit`.
   * Defaults to `cover`: it fills the box and is cut at the edges, and is
   * never stretched. In a box without a fixed height it shows the whole
   * photo.
   */
  fit?: ImageFit;
}

export function Image({
  alt,
  className,
  fallback,
  onError,
  onLoad,
  fit = 'cover',
  ref: userRef,
  ...props
}: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const forkedRef = useForkedRef(userRef, ref);

  // Set while the fallback replaces the image from the props.
  const isFallbackInUse = useRef(false);

  const setLoaded = () => {
    ref.current?.setAttribute('data-state', 'loaded');
  };

  const setFailed = (image: HTMLImageElement) => {
    if (!isFallbackInUse.current && !!fallback) {
      // With srcset the browser ignores src and tries the failed candidate
      // again, so remove srcset and sizes.
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.src = fallback;
      isFallbackInUse.current = true;
    }

    image.setAttribute('data-state', 'error');
  };

  // React only writes the props that changed. For a new image, put back
  // what the fallback removed, so it does not keep the fallback or load
  // the wrong size. Then sync `data-state` for both mount (images that
  // loaded or failed before hydration) and subsequent src/srcSet/sizes changes.
  const { src, srcSet, sizes } = props;
  useSafeLayoutEffect(() => {
    const image = ref.current!;
    if (isFallbackInUse.current) {
      isFallbackInUse.current = false;
      setAttribute(image, 'srcset', srcSet);
      setAttribute(image, 'sizes', sizes);
      image.src = src;
    }
    if (!image.complete) {
      image.setAttribute('data-state', 'loading');
      return;
    }
    if (image.naturalWidth > 0) {
      setLoaded();
    } else {
      setFailed(image);
    }
  }, [src, srcSet, sizes]);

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

function setAttribute(element: Element, name: string, value?: string) {
  if (value === undefined) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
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
