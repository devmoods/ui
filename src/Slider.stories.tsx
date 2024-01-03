import { useId } from 'react';

import { Counter, useCounterState } from './Counter';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { Slider, useSliderState } from './Slider';
import { ViewSource } from './storybook/ViewSource';

export const category = 'forms';

export function Basic() {
  const state = useSliderState(0);
  const step = useCounterState(1);
  const min = useCounterState(0);
  const max = useCounterState(100);
  const maxId = useId();

  return (
    <Stack spacing="l">
      <Panel>
        <Stack>
          <Counter {...step} />
          <Counter {...min} />
          <Counter id={maxId} {...max} />
        </Stack>
      </Panel>

      <ViewSource>
        <Slider
          {...state}
          step={+(step.value ?? 0)}
          min={+(min.value ?? 0)}
          max={+(max.value ?? 0)}
        />
      </ViewSource>

      <div>
        <code>value = {state.value}</code>
      </div>
    </Stack>
  );
}
