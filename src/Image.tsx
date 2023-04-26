import * as React from 'react';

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
  fallback,
  onError,
  onLoad,
  ...props
}: ImageProps) {
  const [isFallbackInUse, setFallbackInUse] = React.useState(false);

  const handleOnLoad: React.UIEventHandler<HTMLImageElement> = event => {
    if (onLoad) onLoad(event);
    setFallbackInUse(false);
  };

  const handleError: React.UIEventHandler<HTMLImageElement> = event => {
    onError?.(event);

    if (!isFallbackInUse && !!fallback) {
      // eslint-disable-next-line no-param-reassign
      event.currentTarget.src = fallback;
      setFallbackInUse(true);
    }
  };

  return (
    <img alt={alt} onLoad={handleOnLoad} onError={handleError} {...props} />
  );
}
