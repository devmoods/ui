import React from 'react';
import { Stack } from '../Layout';
import { useTheme } from '../theme';
import { Input } from '../Input';
import { Button } from '../Button';

export default {
  title: 'Mobile App'
};

export function MobileApp() {
  const { tokens } = useTheme();
  return (
    <Stack spacing="l">
      <h1>Hello World</h1>
      <Input />
      <Input />
      <Button>Save</Button>
    </Stack>
  );
}
