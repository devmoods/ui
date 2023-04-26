import * as React from 'react';

export interface ImageProps
  extends React.DetailedHTMLProps<
    React.HTMLAttributes<HTMLImageElement>,
    HTMLImageElement
  > {
  src: string;
  alt?: string;
}

export function Image(props: ImageProps) {
  return <img {...props} alt={props.alt} />;
}
