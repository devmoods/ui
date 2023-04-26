import * as React from 'react';

import styles from './Image.module.scss';
import { cx } from './utils';

export interface ImageProps
  extends React.DetailedHTMLProps<
    React.HTMLAttributes<HTMLImageElement>,
    HTMLImageElement
  > {
  src: string;
  fallback?: string;
  alt?: string;
}

export function Image({
  alt,
  className,
  fallback,
  onError,
  onLoad,
  ...props
}: ImageProps) {
  const ref = React.useRef<HTMLImageElement>(null);

  const [isFallbackInUse, setFallbackInUse] = React.useState(false);

  const setLoaded = () => {
    ref.current?.setAttribute('data-state', 'loaded');
    setFallbackInUse(false);
  };

  const handleOnLoad: React.UIEventHandler<HTMLImageElement> = event => {
    onLoad?.(event);
    setLoaded();
  };

  const handleError: React.UIEventHandler<HTMLImageElement> = event => {
    onError?.(event);

    if (!isFallbackInUse && !!fallback) {
      // eslint-disable-next-line no-param-reassign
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
      {...props}
    />
  );
}
