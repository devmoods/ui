import * as React from 'react';

import { Button } from './Button';
import { Spacer, Stack } from './Layout';
import { ProgressBar } from './ProgressBar';
import { useCounter } from './useCounter';

export default {
  title: 'ProgressBar',
  component: ProgressBar
};

export const Intro = () => {
  const counter = useCounter(4, 10);
  return (
    <>
      <ProgressBar value={counter.value / 100} />
      <Spacer />

      <Stack horizontal>
        <Button onClick={counter.increase}>Increase</Button>
        <Button variant="outlined" onClick={counter.reset}>
          Reset
        </Button>
      </Stack>
    </>
  );
};
