import { useId } from 'react';

import { Counter, useCounterState } from './Counter';
import { Label } from './Form';

export const category = 'forms';

/**
 * Keep the number in state with `useCounterState`. Give the field a name
 * with `Label` and `htmlFor`, so screen readers say what it counts.
 */
export function Controlled() {
  const id = useId();
  const state = useCounterState(2);
  return (
    <>
      <Label htmlFor={id}>Tickets</Label>
      <Counter id={id} {...state} min={1} max={5} />

      <p className="dmk-margin-top-m">
        Total: {Number(state.value || 0) * 250} kr
      </p>
    </>
  );
}

/**
 * Without `value`, the Counter keeps the number itself. The + button is
 * disabled at `max`.
 */
export function Uncontrolled() {
  const id = useId();
  return (
    <>
      <Label htmlFor={id}>Guests</Label>
      <Counter id={id} name="guests" defaultValue={4} min={1} max={4} />
    </>
  );
}
