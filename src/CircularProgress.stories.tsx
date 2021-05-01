import * as React from 'react';

import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';

export function Basic() {
  return (
    <Stack>
      <Stack horizontal>
        <CircularProgress size={24} />
        <CircularProgress size={32} />
        <CircularProgress size={40} />
        <CircularProgress size={48} />
        <CircularProgress size={64} thickness={1} />
      </Stack>
      <Stack horizontal>
        <CircularProgress size={24} color="#444" />
        <CircularProgress size={32} color="#444" />
        <CircularProgress size={40} color="#444" />
        <CircularProgress size={48} color="#444" />
        <CircularProgress size={64} color="#444" />
      </Stack>
    </Stack>
  );
}
