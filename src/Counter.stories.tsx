import * as React from 'react';

import { Counter, useCounterState } from './Counter';
import { Stack } from './Layout';

export function Basic() {
  const state = useCounterState();
  return (
    <Stack>
      <h3 className="dmk-text-title2">Controlled</h3>
      <div>
        <Counter {...state} />
        Value: {state.value}
      </div>

      <h3 className="dmk-text-title2">Uncontrolled</h3>
      <Counter max={2} defaultValue={1} />
    </Stack>
  );
}
