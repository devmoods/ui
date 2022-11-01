import * as React from 'react';

import { Badge, type BadgeIntent } from './Badge';
import { Button } from './Button';
import { Stack } from './Layout';
import { Switch, useSwitchState } from './Switch';
import { useCycle } from './useCycle';

export function Basic() {
  const intent = useCycle<BadgeIntent>([
    'danger',
    'warning',
    'success',
    'none'
  ]);
  const pill = useSwitchState();
  return (
    <Stack alignItems="flex-start">
      <Badge intent={intent.value} pill={pill.checked}>
        {intent.value}
      </Badge>
      <Button onClick={intent.next}>Change Intent</Button>
      <Switch {...pill}>Pill</Switch>
    </Stack>
  );
}
