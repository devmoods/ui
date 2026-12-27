import styles from './Switch.stories.module.scss';

import { useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { HapticsProvider, useHaptic } from './haptics';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export function Playground() {
  const [checked, setChecked] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const [description, setDescription] = useState(false);
  const [labelStart, setLabelStart] = useState(false);

  const code = jsx(
    'Switch',
    [
      'checked={checked}',
      'onChange={(e) => setChecked(e.currentTarget.checked)}',
      description && 'description="We send it when the order is paid"',
      labelStart && 'labelPosition="start"',
      disabled && 'disabled',
      error && 'error',
    ],
    'Send me a receipt by email',
  );

  return (
    <>
      <Intro>
        A Switch turns a setting on or off, and the change takes effect at once.
        For a choice that is saved with a form, use a Checkbox. The text is the
        label, so tapping it also flips the switch. <code>description</code>{' '}
        adds a second line, and <code>labelPosition="start"</code> moves the
        toggle to the end of the row. When you control the switch, the form
        follows <code>checked</code> even if you cancel the click.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={description}
              onChange={(e) => setDescription(e.currentTarget.checked)}
            >
              Description
            </Switch>
            <Switch
              checked={labelStart}
              onChange={(e) => setLabelStart(e.currentTarget.checked)}
            >
              Label at the start
            </Switch>
          </>
        }
      >
        <div className={styles.narrow}>
          <Switch
            checked={checked}
            onChange={(e) => setChecked(e.currentTarget.checked)}
            description={
              description ? 'We send it when the order is paid' : undefined
            }
            labelPosition={labelStart ? 'start' : 'end'}
            disabled={disabled}
            error={error}
          >
            Send me a receipt by email
          </Switch>
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A settings page. Each Switch fills its row with the toggle at the end
 * (`labelPosition="start"`), so the user can tap anywhere on the row. The
 * `description` is the second line.
 */
export function Settings() {
  const [settings, setSettings] = useState({
    reminders: true,
    weeklySummary: true,
    sharePublicly: false,
    autoPause: true,
  });

  const toggle = (key: keyof typeof settings) => ({
    checked: settings[key],
    onChange: () => setSettings((old) => ({ ...old, [key]: !old[key] })),
  });

  return (
    <Stack spacing="l" className={styles.narrow}>
      <Card title="Notifications">
        <ListGroup flush>
          <ListGroupItem>
            <Switch
              className={styles.row}
              {...toggle('reminders')}
              labelPosition="start"
              description="A nudge at 07:00 on days you plan to run"
            >
              Run reminders
            </Switch>
          </ListGroupItem>
          <ListGroupItem>
            <Switch
              className={styles.row}
              {...toggle('weeklySummary')}
              labelPosition="start"
              description="Distance and time, every Sunday"
            >
              Weekly summary
            </Switch>
          </ListGroupItem>
        </ListGroup>
      </Card>
      <Card title="Activities">
        <ListGroup flush>
          <ListGroupItem>
            <Switch
              className={styles.row}
              {...toggle('autoPause')}
              labelPosition="start"
              description="Stop the clock when you stand still"
            >
              Auto pause
            </Switch>
          </ListGroupItem>
          <ListGroupItem>
            <Switch
              className={styles.row}
              {...toggle('sharePublicly')}
              labelPosition="start"
              description={
                settings.sharePublicly
                  ? 'Everyone can see your runs and routes'
                  : 'Only you can see your runs'
              }
            >
              Share my runs
            </Switch>
          </ListGroupItem>
        </ListGroup>
      </Card>
    </Stack>
  );
}

/**
 * Disabled switches with the reason in the description. Say why a setting
 * is locked and how to unlock it, or the user is stuck.
 */
export function Disabled() {
  const [phone, setPhone] = useState(false);
  const [sms, setSms] = useState(false);

  return (
    <Card className={styles.narrow} title="Order updates">
      <ListGroup flush>
        <ListGroupItem>
          <Switch
            className={styles.row}
            checked
            disabled
            labelPosition="start"
            description="Always on. The law says we must send them."
          >
            Receipts by email
          </Switch>
        </ListGroupItem>
        <ListGroupItem>
          <Switch
            className={styles.row}
            checked={sms}
            onChange={(e) => setSms(e.currentTarget.checked)}
            disabled={!phone}
            labelPosition="start"
            description={
              phone
                ? 'Sent to 912 34 567'
                : 'Add a phone number to turn this on'
            }
          >
            Text me when the parcel is on its way
          </Switch>
        </ListGroupItem>
        <ListGroupItem
          title={phone ? '912 34 567' : 'No phone number'}
          end={
            <Button
              variant="outlined"
              size="m"
              onClick={() => {
                setPhone(!phone);
                setSms(false);
              }}
            >
              {phone ? 'Remove' : 'Add number'}
            </Button>
          }
        />
      </ListGroup>
    </Card>
  );
}

/**
 * Haptics from a native shell. iOS ticks when a switch is toggled. An app
 * in a `WKWebView` can give its own haptics with `HapticsProvider`
 * instead, and then the browser does not tick too. Here the provider
 * writes each tick in a log, where a real app would call the native code.
 */
export function NativeHaptics() {
  const [ticks, setTicks] = useState<string[]>([]);
  const [wifi, setWifi] = useState(true);
  const [bluetooth, setBluetooth] = useState(false);

  return (
    <HapticsProvider
      haptic={(kind) => setTicks((log) => [kind, ...log].slice(0, 5))}
    >
      <Card className={styles.narrow} title="Connections">
        <ListGroup flush>
          <ListGroupItem>
            <Switch
              className={styles.row}
              checked={wifi}
              onChange={(e) => setWifi(e.currentTarget.checked)}
              labelPosition="start"
            >
              Wi-Fi
            </Switch>
          </ListGroupItem>
          <ListGroupItem>
            <Switch
              className={styles.row}
              checked={bluetooth}
              onChange={(e) => setBluetooth(e.currentTarget.checked)}
              labelPosition="start"
            >
              Bluetooth
            </Switch>
          </ListGroupItem>
        </ListGroup>
        <p role="log" className="dmk-text-muted dmk-margin-top-s">
          {ticks.length === 0
            ? 'Toggle a switch to see the ticks.'
            : `Ticks: ${ticks.join(', ')}`}
        </p>
      </Card>
    </HapticsProvider>
  );
}

/**
 * The four kinds of haptics, from `useHaptic`. Try it on a phone. Your app
 * calls `success` when work is done and `error` when it failed. An iPhone
 * ticks twice for a success and three times for an error.
 */
export function HapticKinds() {
  const haptic = useHaptic();

  return (
    <Stack horizontal spacing="s" style={{ flexWrap: 'wrap' }}>
      <Button variant="outlined" onClick={() => haptic('selection')}>
        Selection
      </Button>
      <Button variant="outlined" onClick={() => haptic('impact')}>
        Impact
      </Button>
      <Button variant="outlined" onClick={() => haptic('success')}>
        Success
      </Button>
      <Button variant="outlined" onClick={() => haptic('error')}>
        Error
      </Button>
    </Stack>
  );
}
