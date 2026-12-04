import { Rating, useRatingState } from './Rating';

export function Basic() {
  const state = useRatingState();
  return (
    <Rating
      name="rate-1"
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
      name="rate-2"
      labels={['Bad', 'OK', 'Good', 'Great', 'Awesome']}
      showLabel
      max={5}
      {...state}
    />
  );
}

/** Without `value`, Rating keeps its own state. Read it from the form. */
export function Uncontrolled() {
  return <Rating name="rate-3" defaultValue={3} max={5} />;
}
