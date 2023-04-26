import * as React from 'react';

import { Image } from './Image';
// @ts-ignore
import image from './storybook/test.png';

export function Basic() {
  return <Image src={image} />;
}

export function Fallback() {
  return <Image src="" fallback={image} />;
}

export function NoFallback() {
  return <Image src="" />;
}
