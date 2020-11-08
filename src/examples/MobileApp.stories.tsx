import * as React from 'react';

import { Button } from '../Button';
import { Input } from '../Input';
import { Stack } from '../Layout';
import { useTheme } from '../theme';

export default {
  title: 'Mobile App'
};

export function MobileApp() {
  const { tokens } = useTheme();
  return (
    <Stack spacing="l">
      <h1>Hello World</h1>
      <Input label="Name" />
      <Input label="Email" />
      <Button>Save</Button>
    </Stack>
  );
}
