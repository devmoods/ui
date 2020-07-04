import React from 'react';
import { Stack } from '../Layout';
import { useTheme } from '../theme';

export default {
  title: 'Mobile App'
};

export function MobileApp() {
  const { tokens } = useTheme();
  return (
    <Stack>
      <h1>Hello World</h1>
      <pre>{JSON.stringify(tokens, null, 2)}</pre>
    </Stack>
  );
}
