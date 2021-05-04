import * as React from 'react';

import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { Slider } from './Slider';

export function Basic() {
  const [value, setValue] = React.useState(2);
  const onChange: React.ChangeEventHandler<HTMLInputElement> = e =>
    setValue(+e.currentTarget.value);

  return (
    <Stack>
      <Slider value={value} onChange={onChange} min={1} max={10} />
      <Stack horizontal>
        <CircularProgress size={24} thickness={value} />
        <CircularProgress size={32} thickness={value} />
        <CircularProgress size={40} thickness={value} />
        <CircularProgress size={48} thickness={value} />
        <CircularProgress size={64} thickness={value} />
      </Stack>
      <Stack horizontal>
        <CircularProgress size={24} color="#444" thickness={value} />
        <CircularProgress size={32} color="#444" thickness={value} />
        <CircularProgress size={40} color="#444" thickness={value} />
        <CircularProgress size={48} color="#444" thickness={value} />
        <CircularProgress size={64} color="#444" thickness={value} />
      </Stack>
    </Stack>
  );
}
