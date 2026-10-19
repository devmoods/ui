import styles from './Switch.stories.module.scss';

import { useState, type ReactNode } from 'react';

import { Button } from './Button';
import { Card } from './Card';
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

  const code = jsx(
    'Switch',
    [
      'checked={checked}',
      'onChange={(e) => setChecked(e.currentTarget.checked)}',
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
        label, so tapping it also flips the switch.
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
          </>
        }
      >
        <Switch
          checked={checked}
          onChange={(e) => setChecked(e.currentTarget.checked)}
          disabled={disabled}
          error={error}
        >
          Send me a receipt by email
        </Switch>
      </PlaygroundLayout>
    </>
  );
}

function SettingText({
  title,
  description,
}: {
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <span className={styles.text}>
      <span className={styles.title}>{title}</span>
      {description && <span className={styles.description}>{description}</span>}
    </span>
  );
}

/**
 * A settings page. Each Switch fills its row, so the user can tap anywhere
 * on the row. The title and description are both part of the label.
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
            <Switch className={styles.row} {...toggle('reminders')}>
              <SettingText
                title="Run reminders"
                description="A nudge at 07:00 on days you plan to run"
              />
            </Switch>
          </ListGroupItem>
          <ListGroupItem>
            <Switch className={styles.row} {...toggle('weeklySummary')}>
              <SettingText
                title="Weekly summary"
                description="Distance and time, every Sunday"
              />
            </Switch>
          </ListGroupItem>
        </ListGroup>
      </Card>
      <Card title="Activities">
        <ListGroup flush>
          <ListGroupItem>
            <Switch className={styles.row} {...toggle('autoPause')}>
              <SettingText
                title="Auto pause"
                description="Stop the clock when you stand still"
              />
            </Switch>
          </ListGroupItem>
          <ListGroupItem>
            <Switch className={styles.row} {...toggle('sharePublicly')}>
              <SettingText
                title="Share my runs"
                description={
                  settings.sharePublicly
                    ? 'Everyone can see your runs and routes'
                    : 'Only you can see your runs'
                }
              />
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
          <Switch className={styles.row} checked disabled>
            <SettingText
              title="Receipts by email"
              description="Always on. The law says we must send them."
            />
          </Switch>
        </ListGroupItem>
        <ListGroupItem>
          <Switch
            className={styles.row}
            checked={sms}
            onChange={(e) => setSms(e.currentTarget.checked)}
            disabled={!phone}
          >
            <SettingText
              title="Text me when the parcel is on its way"
              description={
                phone
                  ? 'Sent to 912 34 567'
                  : 'Add a phone number to turn this on'
              }
            />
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
