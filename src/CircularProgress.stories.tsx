import * as React from 'react';

import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';

export default {
  title: 'CircularProgress',
  component: CircularProgress
};

export function Basic() {
  return (
    <>
      <Stack horizontal>
        <CircularProgress size={24} />
        <CircularProgress size={32} />
        <CircularProgress size={40} />
        <CircularProgress size={48} />
        <CircularProgress size={64} />
      </Stack>
      <Stack horizontal>
        <CircularProgress size={24} color="#444" />
        <CircularProgress size={32} color="#444" />
        <CircularProgress size={40} color="#444" />
        <CircularProgress size={48} color="#444" />
        <CircularProgress size={64} color="#444" />
      </Stack>
    </>
  );
}
