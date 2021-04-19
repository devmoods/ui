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
    <div style={{ background: '#ddd' }}>
      <div
        style={{
          width: 375,
          height: 677,
          overflow: 'scroll',
          background: '#fff',
          border: '5px solid #444',
          borderRadius: 10
        }}
      >
        <Stack spacing="l" padding="m">
          <h1 className="dmk-text-title1 dmk-text-semibold">Hello World</h1>
          <Input label="Name" />
          <Input label="Email" />
          <Button>Save</Button>
        </Stack>
      </div>
    </div>
  );
}
