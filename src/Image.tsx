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
  /**
   * What the image shows, for screen readers. Use `alt=""` for an image
   * that is only decoration. Without it, screen readers read the file name.
   */
  alt?: string;
  /**
   * How the photo fills a box with a fixed size, like `object-fit`.
   * Defaults to `cover`: it fills the box and is cut at the edges, and is
   * never stretched. In a box without a fixed height it shows the whole
   * photo.
   */
  fit?: ImageFit;
}

// Each image without alt is reported once, not on every render.
const warnedNoAlt = new Set<string>();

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
  if (
    process.env.NODE_ENV !== 'production' &&
    alt == null &&
    !warnedNoAlt.has(props.src)
  ) {
    warnedNoAlt.add(props.src);
    // oxlint-disable-next-line no-console
    console.warn(
      `Image: "${props.src}" has no alt, so screen readers read the file name. Say what it shows, or use alt="" for decoration.`,
    );
  }

  const ref = useRef<HTMLImageElement>(null);
  const forkedRef = useForkedRef(userRef, ref);

  // The failure belongs to the original source. A new fallback for the
  // same source takes effect without another request for the broken image.
  const { src, srcSet, sizes } = props;
  const [failed, setFailed] = useState<Pick<
    ImageProps,
    'src' | 'srcSet' | 'sizes'
  > | null>(null);
  if (
    failed &&
    (failed.src !== src || failed.srcSet !== srcSet || failed.sizes !== sizes)
  ) {
    setFailed(null);
  }
  const replacement = failed && fallback ? fallback : undefined;

  const setLoaded = () => {
    ref.current?.setAttribute('data-state', 'loaded');
    if (!replacement) {
      setFailed(null);
    }
  };

  const setError = (image: HTMLImageElement) => {
    if (!failed) {
      setFailed({ src, srcSet, sizes });
    }
    image.setAttribute('data-state', 'error');
  };

  // An image may have loaded or failed before hydration. A failed
  // fallback stays in place, so a second error does not start a retry.
  useSafeLayoutEffect(() => {
    const image = ref.current!;
    if (!image.complete) {
      image.setAttribute('data-state', replacement ? 'error' : 'loading');
    } else if (image.naturalWidth > 0) {
      setLoaded();
    } else {
      setError(image);
    }
  }, [src, srcSet, sizes, replacement]);

  const handleOnLoad: UIEventHandler<HTMLImageElement> = (event) => {
    onLoad?.(event);
    setLoaded();
  };

  const handleError: UIEventHandler<HTMLImageElement> = (event) => {
    onError?.(event);
    setError(event.currentTarget);
  };

  return (
    <img
      {...props}
      // A srcSet would take precedence over the fallback.
      sizes={replacement ? undefined : sizes}
      srcSet={replacement ? undefined : srcSet}
      src={replacement ?? src}
      ref={forkedRef}
      alt={alt}
      className={cx(styles.image, className)}
      onLoad={handleOnLoad}
      onError={handleError}
      data-fit={fit}
    />
  );
}

// oxlint-disable-next-line typescript/no-empty-object-type -- public, and apps can extend it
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
