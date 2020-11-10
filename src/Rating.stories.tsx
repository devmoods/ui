import * as React from 'react';

import { Rating } from './Rating';

export default {
  title: 'Rating',
  component: Rating
};

export function Basic() {
  return <Rating name="rate" />;
}
