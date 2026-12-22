import { useState } from 'react';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { formatRelativeTime } from './format';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { RelativeTime } from './RelativeTime';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const OFFSETS = {
  now: 0,
  minutes: -5 * MINUTE,
  hours: -3 * HOUR,
  days: -2 * DAY,
  weeks: -15 * DAY,
  future: 2 * DAY,
};

export function Playground() {
  // Set once, so the story shows the text change with the clock.
  const [loadedAt] = useState(() => Date.now());
  const [when, setWhen] = useState<keyof typeof OFFSETS>('minutes');
  const [format, setFormat] = useState<'long' | 'short' | 'narrow'>('long');
  const [locale, setLocale] = useState<'en' | 'nb-NO' | 'de'>('en');

  const date = new Date(loadedAt + OFFSETS[when]);
  const code = jsx('RelativeTime', [
    `date="${date.toISOString()}"`,
    format !== 'long' && `format="${format}"`,
    locale !== 'en' && `locale="${locale}"`,
  ]);

  return (
    <>
      <Intro>
        RelativeTime shows how long ago something happened, like{' '}
        <RelativeTime date={loadedAt - 5 * MINUTE} />, and keeps the text up to
        date while the page is open. Choose “now” and wait a minute. The words
        come from the locale, so every language works. Hover the text for the
        exact date and time.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="When">
              <Toggles
                name="when"
                wrap
                value={when}
                onChange={setWhen}
                options={[
                  ['now', 'Now'],
                  ['minutes', '5 minutes ago'],
                  ['hours', '3 hours ago'],
                  ['days', '2 days ago'],
                  ['weeks', '15 days ago'],
                  ['future', 'In 2 days'],
                ]}
              />
            </Control>
            <Control label="Format">
              <Toggles
                name="format"
                value={format}
                onChange={setFormat}
                options={[
                  ['long', 'Long'],
                  ['short', 'Short'],
                  ['narrow', 'Narrow'],
                ]}
              />
            </Control>
            <Control label="Locale">
              <Toggles
                name="locale"
                wrap
                value={locale}
                onChange={setLocale}
                options={[
                  ['en', 'English'],
                  ['nb-NO', 'Norwegian'],
                  ['de', 'German'],
                ]}
              />
            </Control>
          </>
        }
      >
        <RelativeTime
          className="dmk-text-title2"
          date={date}
          format={format}
          locale={locale}
        />
      </PlaygroundLayout>
    </>
  );
}

const ACTIVITY = [
  { id: 1, name: 'Kari Nordmann', text: 'paid invoice 2026-041', ago: 40_000 },
  { id: 2, name: 'Ola Hansen', text: 'added 3 products', ago: 25 * MINUTE },
  { id: 3, name: 'Kari Nordmann', text: 'changed the price', ago: 5 * HOUR },
  { id: 4, name: 'Nora Berg', text: 'joined the team', ago: 9 * DAY },
];

/** An activity feed. `format="narrow"` keeps the time short at the end of each row, so the rows fit on a phone. */
export function ActivityFeed() {
  const [loadedAt] = useState(() => Date.now());
  return (
    <ListGroup style={{ maxWidth: 480 }}>
      {ACTIVITY.map((item) => (
        <ListGroupItem
          key={item.id}
          start={<Avatar name={item.name} size={36} aria-hidden />}
          title={item.name}
          description={item.text}
          end={
            <RelativeTime
              className="dmk-text-footnote dmk-text-muted"
              date={loadedAt - item.ago}
              format="narrow"
            />
          }
        />
      ))}
    </ListGroup>
  );
}

/** A "Saved 2 minutes ago" line under a form. Set the date when the save is done, and the text follows the clock by itself. It is not in a live region (`role="status"`), so screen readers do not read it again each minute. */
export function LastSaved() {
  const [savedAt, setSavedAt] = useState<number | null>(null);
  return (
    <Card title="Draft" style={{ maxWidth: 420 }}>
      <Stack horizontal spacing="m" alignItems="center">
        <Button onClick={() => setSavedAt(Date.now())}>Save</Button>
        <span className="dmk-text-body2 dmk-text-muted">
          {savedAt === null ? (
            'Not saved yet'
          ) : (
            <>
              Saved <RelativeTime date={savedAt} />
            </>
          )}
        </span>
      </Stack>
    </Card>
  );
}

const BACKUPS = [
  { id: 1, ago: 3 * HOUR, size: '1.2 GB' },
  { id: 2, ago: 27 * HOUR, size: '1.2 GB' },
  { id: 3, ago: 8 * DAY, size: '1.1 GB' },
];

/**
 * `formatRelativeTime` from `@devmoods/ui/format` gives the same text as a
 * string, for an `aria-label`, a notification or a page title. Here each
 * Restore button gets its own name, like "Restore the backup from 3 hours
 * ago", so screen reader users know which one they press. The string does
 * not follow the clock.
 */
export function AsText() {
  const [loadedAt] = useState(() => Date.now());
  return (
    <Card title="Backups" style={{ maxWidth: 420 }}>
      <ListGroup flush>
        {BACKUPS.map((backup) => {
          const date = loadedAt - backup.ago;
          return (
            <ListGroupItem
              key={backup.id}
              title={<RelativeTime date={date} />}
              description={backup.size}
              end={
                <Button
                  size="s"
                  variant="outlined"
                  aria-label={`Restore the backup from ${formatRelativeTime(date, { now: loadedAt })}`}
                >
                  Restore
                </Button>
              }
            />
          );
        })}
      </ListGroup>
    </Card>
  );
}
