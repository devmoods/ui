'use client';

import {
  Button,
  Calendar,
  Card,
  Checkbox,
  createTheme,
  DateRangeCalendar,
  type DateRange,
  Grid,
  Input,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  NotificationBadge,
  Picker,
  SegmentedControl,
  Select,
  Stack,
  ThemeScope,
  TimePicker,
} from '@devmoods/ui';
import { useState } from 'react';

// No borders on fields, like retro-os, which draws them with a shadow.
const noBorders = createTheme({ colors: { formsBorderWidth: '0px' } });

// Small fields and buttons, like the wall-street theme.
const dense = createTheme({
  colors: { formsPadding: '6px' },
  typography: { scale: 0.9 },
  button: { height: { s: '26px', m: '32px', l: '40px' } },
});

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
];

// Each click is written to the page, so a test can read which ran.
function useClicks() {
  const [clicks, setClicks] = useState<string[]>([]);
  const onClick = (name: string) => () => setClicks((all) => [...all, name]);
  return [clicks.join(','), onClick] as const;
}

// Things a finger must be able to hit on a phone: 44px, also when they look
// smaller. jsdom has no layout, so tests/touch-sizes.spec.ts checks them.
export default function Page() {
  const [clicks, onClick] = useClicks();
  const [day, setDay] = useState<Date | null>(null);
  const [range, setRange] = useState<DateRange | null>(null);
  return (
    <Stack padding="m" spacing="l">
      <Button size={['s', 'm', 'l']}>Responsive</Button>
      <ThemeScope theme={noBorders}>
        <Stack horizontal spacing="m">
          <Button size="s" variant="outlined">
            Small outlined
          </Button>
          <Button variant="outlined">Outlined</Button>
        </Stack>
      </ThemeScope>
      {[
        ['plain', 'm'],
        ['responsive', ['s', 'm', 'l']],
        ['large', ['l', 'm', 'm']],
      ].map(([kind, size]) => (
        <Stack horizontal spacing="l" key={kind as string}>
          <Button
            variant="text"
            size={size as 'm'}
            aria-label={`Notifications, 4 unread (${kind})`}
            style={{ minWidth: 44, minHeight: 44 }}
          >
            <NotificationBadge count={4}>
              <span style={{ display: 'block', width: 24, height: 24 }} />
            </NotificationBadge>
          </Button>
          <Button
            variant="text"
            size={size as 'm'}
            aria-label={`Messages, 9+ unread (${kind})`}
            style={{ minWidth: 44, minHeight: 44 }}
          >
            <NotificationBadge count={14} max={9}>
              <span style={{ display: 'block', width: 24, height: 24 }} />
            </NotificationBadge>
          </Button>
        </Stack>
      ))}
      <Stack spacing="m" style={{ width: 120 }} id="long-labels">
        <Button size="s">A label far too long for the button</Button>
        <Button size={['s', 'm', 'l']}>
          A label far too long for the button
        </Button>
        <Button size={['l', 'm', 'm']}>
          A label far too long for the button
        </Button>
      </Stack>
      <ThemeScope theme={dense}>
        <Stack spacing="m">
          <Button>Dense</Button>
          <Stack spacing="xs" id="dense-stack" alignItems="start">
            <Button onClick={onClick('Save')}>Save</Button>
            <Button onClick={onClick('Delete')}>Delete</Button>
          </Stack>
          <Stack spacing="xs" id="responsive-stack" alignItems="start">
            <Button size={['s', 'm', 'l']} onClick={onClick('Edit')}>
              Edit
            </Button>
            <Button size={['s', 'm', 'l']} onClick={onClick('Remove')}>
              Remove
            </Button>
          </Stack>
          <Grid minItemWidth="80px" id="dense-fields">
            <Input label="Dense name" />
            <Select label="Dense size">
              <option>Small</option>
              <option>Large</option>
            </Select>
            <Picker label="Dense fruit" options={fruits} sheet={false} />
          </Grid>
        </Stack>
      </ThemeScope>
      {/* Narrower than seven days of 44px on a 320px phone. */}
      <Card id="calendar-card">
        <Calendar
          value={day ?? new Date(2026, 9, 17)}
          onChange={setDay}
          caption="Day"
        />
        <output>{day?.getDate()}</output>
      </Card>
      <Card id="range-calendar-card">
        <DateRangeCalendar value={range} onChange={setRange} caption="Stay" />
        <output>
          {range?.start?.getDate()}-{range?.end?.getDate()}
        </output>
      </Card>
      <TimePicker label="Time" />
      <Card title="Orders">
        <ListGroup flush>
          <ListGroupItem>
            <LinkOverlay href="#order-1">Order 1</LinkOverlay>
          </ListGroupItem>
          <ListGroupItem>Order 2</ListGroupItem>
          <ListGroupItem>Order 3</ListGroupItem>
        </ListGroup>
      </Card>
      <ListGroup as="div" id="tappable-rows">
        <ListGroupItem as="div">
          <Checkbox>Email me</Checkbox>
        </ListGroupItem>
        <ListGroupItem as="a" href="#settings">
          Settings
        </ListGroupItem>
      </ListGroup>
      <ThemeScope theme={dense}>
        <Stack spacing="s" id="stacked-segments">
          <SegmentedControl
            aria-label="Period"
            size="s"
            defaultValue="day"
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
            ]}
          />
          <SegmentedControl
            aria-label="Sort"
            size="s"
            defaultValue="new"
            options={[
              { value: 'new', label: 'New' },
              { value: 'old', label: 'Old' },
            ]}
          />
        </Stack>
      </ThemeScope>
      <div style={{ width: 310 }}>
        <SegmentedControl
          aria-label="Big counts"
          fullWidth
          defaultValue="a"
          options={['a', 'b', 'c', 'd', 'e'].map((value) => ({
            value,
            label: value.toUpperCase(),
            count: 12345678,
          }))}
        />
      </div>
      {/* Last, so a click that adds text here moves nothing above it. */}
      <output id="clicks">{clicks}</output>
    </Stack>
  );
}
