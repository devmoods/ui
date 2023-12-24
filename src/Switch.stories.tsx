import { Stack } from './Layout';
import { Switch } from './Switch';

export const category = 'forms';

export function Basic() {
  return (
    <div>
      <Switch name="allowCookies"> Allow cookies</Switch>
    </div>
  );
}

export function Disabled() {
  return (
    <Stack spacing="s">
      <Switch name="allowCookies" disabled>
        {' '}
        Allow cookies
      </Switch>
      <Switch name="allowCookies" disabled checked>
        {' '}
        Allow cookies
      </Switch>
    </Stack>
  );
}
