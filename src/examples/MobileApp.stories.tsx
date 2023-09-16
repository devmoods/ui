import * as React from 'react';

import { Button } from '../Button';
import { Input } from '../Input';
import { Stack } from '../Layout';

// eslint-disable-next-line no-restricted-syntax
export default {
  title: 'Mobile App',
};

export function MobileApp() {
  const minViewSize = 200;
  return (
    <div style={{ background: 'var(--colors-gray-10)', position: 'relative' }}>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          width: '100%',
          minWidth: minViewSize,
        }}
      >
        <div
          style={{
            width: 100,
            height: 24,
            borderBottomLeftRadius: 12,
            borderBottomRightRadius: 12,
            background: 'var(--colors-gray-60)',
            margin: '0 auto',
          }}
        ></div>
      </div>
      <div
        style={{
          overflow: 'scroll',
          background: 'var(--colors-white)',
          border: '5px solid var(--colors-gray-60)',
          borderRadius: 10,
          minWidth: minViewSize,
          height: 667,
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
