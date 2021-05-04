import * as React from 'react';

import { Badge, BadgeIntent } from './Badge';
import { Button } from './Button';
import { Stack } from './Layout';
import { useCycle } from './useCycle';

export function Basic() {
  const intent = useCycle<BadgeIntent>([
    'danger',
    'warning',
    'success',
    'none'
  ]);
  return (
    <Stack alignItems="flex-start">
      <Badge intent={intent.value}>{intent.value}</Badge>
      <Button onClick={intent.next}>Change</Button>
    </Stack>
  );
}
