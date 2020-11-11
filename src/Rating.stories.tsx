import * as React from 'react';

import { Rating, useRatingState } from './Rating';

export default {
  title: 'Rating',
  component: Rating
};

export function Basic() {
  const state = useRatingState();
  return (
    <Rating
      name="rate"
      labels={['Bad', 'OK', 'Good', 'Great', 'Awesome']}
      max={5}
      {...state}
    />
  );
}

export function WithShowLabel() {
  const state = useRatingState();
  return (
    <Rating
      name="rate"
      labels={['Bad', 'OK', 'Good', 'Great', 'Awesome']}
      showLabel
      max={5}
      {...state}
    />
  );
}
