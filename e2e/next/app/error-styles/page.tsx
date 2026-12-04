'use client';

import { DateRangeCalendar, Label, Stack, Switch } from '@devmoods/ui';

const noop = () => {};

function Switches({ prefix }: { prefix: string }) {
  return (
    <Stack spacing="s">
      <Switch id={`${prefix}on`} checked onChange={noop}>
        On
      </Switch>
      <Switch id={`${prefix}on-error`} checked error onChange={noop}>
        On, invalid
      </Switch>
      <Switch id={`${prefix}off`} checked={false} onChange={noop}>
        Off
      </Switch>
      <Switch id={`${prefix}off-error`} checked={false} error onChange={noop}>
        Off, invalid
      </Switch>
    </Stack>
  );
}

// Styles that only win because of the order of their CSS rules, to check
// them in the published CSS. jsdom can not see this.
export default function Page() {
  return (
    <Stack padding="m" spacing="l">
      {/* December 2025, with the first days of January from the range at
          the end. */}
      <DateRangeCalendar
        value={{
          start: new Date(2025, 11, 22),
          end: new Date(2026, 0, 10),
        }}
        onChange={noop}
      />
      <Switches prefix="" />
      {/* Like retro-os, which draws edges with a shadow instead. */}
      <div style={{ ['--colors-forms-border-width' as string]: '0px' }}>
        <Switches prefix="no-border-" />
      </div>
      <Label id="label">Label</Label>
      <Label id="label-error" error>
        Label with error
      </Label>
    </Stack>
  );
}
