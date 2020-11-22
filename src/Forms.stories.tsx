import * as React from 'react';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { Select } from './Select';
import { ThemeProvider, createTheme } from './theme';
import { useBoolean } from './useBoolean';

export default {
  title: 'Forms'
};

export const Basic = () => {
  const error = useBoolean(false);
  const disabled = useBoolean(false);
  return (
    <Stack horizontal>
      <Input
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
      />
      <Select
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        options={[
          ['a', 'Option A'],
          ['b', 'Option B']
        ]}
      />
      <Button
        style={{ minWidth: 120, alignSelf: 'start' }}
        disabled={disabled.value}
      >
        Submit
      </Button>
    </Stack>
  );
};
