'use client';

import { DateRangeCalendar, Label, Stack, Switch } from '@devmoods/ui';

const noop = () => {};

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
      <Switch id="switch" checked onChange={noop}>
        Valid
      </Switch>
      <Switch id="switch-error" checked error onChange={noop}>
        Invalid
      </Switch>
      <Switch id="switch-error-off" checked={false} error onChange={noop}>
        Invalid off
      </Switch>
      <Label id="label">Label</Label>
      <Label id="label-error" error>
        Label with error
      </Label>
    </Stack>
  );
}
