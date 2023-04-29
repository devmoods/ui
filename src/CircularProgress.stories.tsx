import * as React from 'react';

import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { Slider, useSliderState } from './Slider';

export function Basic() {
  const slider = useSliderState(2);
  const thickness = slider.value;

  return (
    <Stack>
      <Slider {...slider} min={1} max={10} />
      <Stack horizontal>
        <CircularProgress size={24} thickness={thickness} />
        <CircularProgress size={32} thickness={thickness} />
        <CircularProgress size={40} thickness={thickness} />
        <CircularProgress size={48} thickness={thickness} />
        <CircularProgress size={64} thickness={thickness} />
      </Stack>
      <Stack horizontal>
        <CircularProgress size={24} color="#444" thickness={thickness} />
        <CircularProgress size={32} color="#444" thickness={thickness} />
        <CircularProgress size={40} color="#444" thickness={thickness} />
        <CircularProgress size={48} color="#444" thickness={thickness} />
        <CircularProgress size={64} color="#444" thickness={thickness} />
      </Stack>
    </Stack>
  );
}
