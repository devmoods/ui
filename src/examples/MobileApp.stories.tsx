import * as React from 'react';

import { Button } from '../Button';
import { Input } from '../Input';
import { Stack } from '../Layout';

// eslint-disable-next-line no-restricted-syntax
export default {
  title: 'Mobile App'
};

export function MobileApp() {
  return (
    <div style={{ background: 'var(--colors-gray-10)' }}>
      <div
        style={{
          width: 375,
          height: 677,
          overflow: 'scroll',
          background: 'var(--colors-white)',
          border: '5px solid var(--colors-gray-60)',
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
