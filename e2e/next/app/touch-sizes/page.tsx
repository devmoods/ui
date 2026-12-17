'use client';

import {
  Button,
  Calendar,
  Card,
  createTheme,
  Grid,
  Input,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  Picker,
  Select,
  Stack,
  ThemeScope,
  TimePicker,
} from '@devmoods/ui';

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

const noop = () => {};

// Things a finger must be able to hit on a phone: 44px, also when they look
// smaller. jsdom has no layout, so tests/touch-sizes.spec.ts checks them.
export default function Page() {
  return (
    <Stack padding="m" spacing="l">
      <Button size={['s', 'm', 'l']}>Responsive</Button>
      <ThemeScope theme={dense}>
        <Stack spacing="m">
          <Button>Dense</Button>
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
      {/* Narrower than seven days of 44px. */}
      <div style={{ width: 280 }} id="narrow-calendar">
        <Calendar value={new Date(2026, 9, 17)} onChange={noop} />
      </div>
      <TimePicker label="Time" />
      <Card title="Orders">
        <ListGroup flush>
          <ListGroupItem>
            <LinkOverlay href="#order-1">Order 1</LinkOverlay>
          </ListGroupItem>
          <ListGroupItem>Order 2</ListGroupItem>
        </ListGroup>
      </Card>
    </Stack>
  );
}
