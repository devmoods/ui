'use client';

import {
  Checkbox,
  DateRangeCalendar,
  EmptyState,
  Label,
  LoadError,
  NotificationBadge,
  NumberInput,
  OtpInput,
  Picker,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Switch,
} from '@devmoods/ui';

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
      <Checkbox id={`${prefix}checkbox`} checked={false} onChange={noop}>
        Checkbox
      </Checkbox>
      <Checkbox
        id={`${prefix}checkbox-error`}
        checked={false}
        error
        onChange={noop}
      >
        Checkbox, invalid
      </Checkbox>
      <Checkbox id={`${prefix}checkbox-on-error`} checked error onChange={noop}>
        Checkbox, checked and invalid
      </Checkbox>
      <Radio id={`${prefix}radio`} value="a" checked={false} onChange={noop}>
        Radio
      </Radio>
      <Radio
        id={`${prefix}radio-error`}
        value="b"
        checked={false}
        error
        onChange={noop}
      >
        Radio, invalid
      </Radio>
      {[false, true].map((error) => (
        <RadioGroup
          key={String(error)}
          id={`${prefix}toggle${error ? '-error' : ''}`}
          aria-label={error ? 'Toggle, invalid' : 'Toggle'}
          variant="toggleGroup"
          value="a"
          error={error}
          onChange={noop}
        >
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      ))}
    </Stack>
  );
}

const fieldOptions = [{ value: 'one', label: 'One' }];

// Select and Picker, with and without an error.
function Fields({ prefix }: { prefix: string }) {
  return (
    <Stack spacing="s">
      {[false, true].map((error) => (
        <div key={String(error)} id={`${prefix}fields${error ? '-error' : ''}`}>
          <Select
            aria-label={error ? 'Select, invalid' : 'Select'}
            error={error ? 'Pick one' : undefined}
            defaultValue="one"
          >
            <option value="one">One</option>
          </Select>
          <Picker
            aria-label={error ? 'Picker, invalid' : 'Picker'}
            options={fieldOptions}
            error={error ? 'Pick one' : undefined}
            defaultValue="one"
          />
          <OtpInput
            label={error ? 'Code, invalid' : 'Code'}
            length={4}
            error={error ? 'Wrong code' : undefined}
          />
        </div>
      ))}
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
      <Fields prefix="" />
      {/* Like retro-os, which draws edges with a shadow instead. */}
      <div style={{ ['--colors-forms-border-width' as string]: '0px' }}>
        <Switches prefix="no-border-" />
        <Fields prefix="no-border-" />
      </div>
      <Label id="label">Label</Label>
      <Label id="label-error" error>
        Label with error
      </Label>
      <NumberInput id="number-valid" label="Valid number" defaultValue="10" />
      <NumberInput id="number-invalid" label="Invalid number" />
      <EmptyState
        id="empty"
        title="Empty"
        icon="i"
        actions={<button>Add</button>}
      />
      <LoadError
        id="load-error"
        size="s"
        title="Failed"
        icon="i"
        onRetry={noop}
      >
        <EmptyState
          id="empty-in-error"
          title="Empty in an error"
          icon="i"
          actions={<button>Add</button>}
        />
      </LoadError>
      <NotificationBadge id="dot-default" count={1} dot>
        <span>Default dot</span>
      </NotificationBadge>
      <NotificationBadge id="dot-explicit" count={1} dot gap="6px">
        <span>Explicit dot</span>
      </NotificationBadge>
      <NotificationBadge count={1} gap="12px">
        <NotificationBadge id="dot-nested" count={1} dot>
          <span>Nested dot</span>
        </NotificationBadge>
      </NotificationBadge>
    </Stack>
  );
}
