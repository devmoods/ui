import styles from './Avatar.stories.module.scss';

import { useState } from 'react';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import photo from './storybook/test.png';
import { Switch } from './Switch';

type Size = '24' | '32' | '40' | '56' | '80';

export function Playground() {
  const [size, setSize] = useState<Size>('56');
  const [withPhoto, setWithPhoto] = useState(false);
  const [name, setName] = useState('Kari Nordmann');

  const code = jsx('Avatar', [
    withPhoto && 'src={photo}',
    `name="${name}"`,
    `size={${size}}`,
  ]);

  return (
    <>
      <Intro>
        An Avatar is a small round picture of a person. Without a photo it shows
        the initials of <code>name</code>: the first letter of the first and the
        last name, or one letter for a single name. With no name it is an empty
        circle. Screen readers read <code>name</code> as the name of the
        picture. Next to a visible name, like in a list, hide it with{' '}
        <code>aria-hidden</code>, so the name is not read twice.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['24', '24'],
                  ['32', '32'],
                  ['40', '40'],
                  ['56', '56'],
                  ['80', '80'],
                ]}
              />
            </Control>
            <Control label="Name">
              <Toggles
                name="name"
                wrap
                value={name}
                onChange={setName}
                options={[
                  ['Kari Nordmann', 'Two names'],
                  ['Ola', 'One name'],
                  ['Anne-Lise Bakke Solberg', 'Three names'],
                  ['Øystein Åsen', 'Ø and Å'],
                  ['', 'No name'],
                ]}
              />
            </Control>
            <Switch
              checked={withPhoto}
              onChange={(e) => setWithPhoto(e.currentTarget.checked)}
            >
              Photo
            </Switch>
          </>
        }
      >
        <Stack horizontal alignItems="center">
          <Avatar
            src={withPhoto ? photo : undefined}
            name={name}
            size={Number(size)}
          />
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

const MEMBERS = [
  {
    name: 'Ingrid Haugen',
    email: 'ingrid@fjellstua.no',
    role: 'Owner',
    photo: true,
  },
  { name: 'Magnus Lie', email: 'magnus@fjellstua.no', role: 'Admin' },
  { name: 'Sofie Berg', email: 'sofie@fjellstua.no', role: 'Member' },
  {
    name: 'Jonas Dahl',
    email: 'jonas.dahl@gmail.com',
    role: 'Invited',
  },
];

/**
 * Team members in a settings page. The avatar is hidden from screen readers,
 * because the name is right next to it.
 */
export function TeamMembers() {
  return (
    <Panel style={{ maxWidth: 560 }}>
      <Stack
        horizontal
        justifyContent="space-between"
        alignItems="center"
        marginBottom="s"
      >
        <h2 className="dmk-text-headline">Team</h2>
        <Button variant="outlined">Invite</Button>
      </Stack>
      <ListGroup flush>
        {MEMBERS.map((member) => (
          <ListGroupItem
            key={member.email}
            start={
              <Avatar
                src={member.photo ? photo : undefined}
                name={member.name}
                aria-hidden
              />
            }
            title={member.name}
            description={member.email}
            end={
              <Badge
                pill
                intent={member.role === 'Invited' ? 'warning' : 'none'}
              >
                {member.role}
              </Badge>
            }
          />
        ))}
      </ListGroup>
    </Panel>
  );
}

const SHARED_WITH = ['Ingrid Haugen', 'Magnus Lie', 'Sofie Berg', 'Jonas Dahl'];

/**
 * A group of avatars that overlap, with a count for the rest. Avatar has no
 * group prop, so the overlap is a few lines of CSS. The text says who it is
 * for screen readers and for people who do not know the faces.
 */
export function AvatarGroup() {
  const shown = SHARED_WITH.slice(0, 3);
  const rest = 5;

  return (
    <Grid minItemWidth={240}>
      <Card
        eyebrow="Shopping list"
        title="Cabin trip to Hemsedal"
        description="14 items, 9 bought"
        actions={
          <Stack horizontal spacing="s" alignItems="center">
            <div className={styles.group} aria-hidden>
              {shown.map((name) => (
                <Avatar key={name} name={name} size={32} />
              ))}
              <span className={styles.more}>+{rest}</span>
            </div>
            <span className="dmk-text-footnote dmk-text-muted">
              {shown[0].split(' ')[0]} and {shown.length - 1 + rest} others
            </span>
          </Stack>
        }
      />
      <Card
        eyebrow="Running club"
        title="Sunday long run, Sognsvann"
        description="Sunday 09:00 · 18 km · 5:45 /km"
        actions={
          <Stack horizontal spacing="s" alignItems="center">
            <div className={styles.group} aria-hidden>
              {SHARED_WITH.slice(1).map((name) => (
                <Avatar key={name} name={name} size={32} />
              ))}
            </div>
            <span className="dmk-text-footnote dmk-text-muted">3 going</span>
          </Stack>
        }
      />
    </Grid>
  );
}

const COMMENTS = [
  {
    name: 'Magnus Lie',
    time: '09:14',
    text: 'Can we move the delivery to Thursday? The truck is full on Wednesday.',
  },
  {
    name: 'Ingrid Haugen',
    time: '09:32',
    text: 'Thursday works. I have told the customer in Drammen.',
    photo: true,
  },
];

/** Comments on an order, with a small avatar next to each one. */
export function Comments() {
  return (
    <Stack as="ul" spacing="m" style={{ maxWidth: 520 }}>
      {COMMENTS.map((comment) => (
        <Stack
          as="li"
          key={comment.time}
          horizontal
          spacing="s"
          alignItems="flex-start"
        >
          <Avatar
            src={comment.photo ? photo : undefined}
            name={comment.name}
            size={32}
            aria-hidden
          />
          <Stack spacing="xs" className={styles.comment}>
            <span className="dmk-text-footnote">
              <strong>{comment.name}</strong>{' '}
              <span className="dmk-text-muted">{comment.time}</span>
            </span>
            <div className={styles.bubble}>{comment.text}</div>
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}

/**
 * Avatars as buttons, to pick whose tasks to show. A button or link Avatar
 * gets a 44px tap area, also when it is drawn smaller, so leave room
 * between small ones: 12px for `size={32}`.
 */
export function AsButtons() {
  const [picked, setPicked] = useState(SHARED_WITH[0]);
  return (
    <Stack spacing="m">
      <div className={styles.buttons}>
        {SHARED_WITH.map((name) => (
          <Avatar
            key={name}
            as="button"
            type="button"
            name={name}
            size={32}
            aria-pressed={name === picked}
            className={name === picked ? styles.picked : undefined}
            onClick={() => setPicked(name)}
          />
        ))}
      </div>
      <p>Tasks for {picked}</p>
    </Stack>
  );
}
