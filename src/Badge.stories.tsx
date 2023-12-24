import { IoIosMail } from 'react-icons/io/index.js';

import { Badge, type BadgeIntent, NotificationBadge } from './Badge';
import { Button } from './Button';
import { Counter, useCounterState } from './Counter';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { Switch, useSwitchState } from './Switch';
import { useCycle } from './useCycle';

export function Basic() {
  const intent = useCycle<BadgeIntent>([
    'danger',
    'warning',
    'success',
    'none',
  ]);
  const pill = useSwitchState();
  return (
    <Stack alignItems="flex-start">
      <Panel>
        <Stack horizontal>
          <Button onClick={intent.next} size="s">
            Random Intent
          </Button>
          <Switch {...pill}>Pill</Switch>
        </Stack>
      </Panel>
      <Stack horizontal>
        <Badge intent={intent.value} pill={pill.checked}>
          {intent.value}
        </Badge>
      </Stack>
    </Stack>
  );
}

export const Notifications = () => {
  const counter = useCounterState(4);
  const dot = useSwitchState(false);
  return (
    <Stack>
      <Panel>
        <Stack horizontal>
          <Counter {...counter} />
          <Switch {...dot}>Dot</Switch>
        </Stack>
      </Panel>
      <div>
        <NotificationBadge
          count={+(counter.value ?? 0)}
          max={10}
          dot={dot.checked}
        >
          <IoIosMail size={32} />
        </NotificationBadge>
      </div>
    </Stack>
  );
};
