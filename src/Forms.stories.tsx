import * as React from 'react';

import { Button } from './Button';
import { Counter } from './Counter';
import { Input } from './Input';
import { Stack } from './Layout';
import { Select } from './Select';
import { useBoolean } from './useBoolean';

export const Basic = () => {
  const error = useBoolean(false);
  const disabled = useBoolean(false);
  return (
    <Stack horizontal alignItems="center">
      <Input
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        placeholder="Write something..."
      />
      <Select
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        options={[
          ['a', 'Option A'],
          ['b', 'Option B']
        ]}
      />
      <Counter id="" name="" value={0} onChange={() => {}} />
      <Button
        style={{ minWidth: 120, alignSelf: 'start' }}
        disabled={disabled.value}
      >
        Submit
      </Button>
    </Stack>
  );
};
