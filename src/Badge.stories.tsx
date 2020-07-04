import React from 'react';
import { Badge, BadgeIntent } from './Badge';
import { useCycle } from './useCycle';
import { Button } from './Button';
import { Stack } from './Layout';

export default {
  title: 'Badge'
};

export function Basic() {
  const [intent, nextIntent] = useCycle<BadgeIntent>(['danger', 'none']);
  return (
    <Stack alignItems="flex-start">
      <Badge intent={intent}>{intent}</Badge>
      <Button onClick={nextIntent}>Change</Button>
    </Stack>
  );
}
