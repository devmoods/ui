import * as React from 'react';

import { Stack } from './Layout';

export default {
  title: 'Layout'
};

export function Basic() {
  return (
    <Stack spacing="m" style={{ background: 'purple' }} paddingX="l">
      <div style={{ background: 'pink' }}>Hello World</div>
      <div style={{ background: 'pink' }}>Hello World</div>
      <div style={{ background: 'pink' }}>Hello World</div>
      <Stack horizontal spacing="xxl">
        <div style={{ background: 'green' }}>Hello</div>
        <div style={{ background: 'green' }}>World</div>
      </Stack>
    </Stack>
  );
}
