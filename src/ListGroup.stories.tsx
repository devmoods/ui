import styles from './ListGroup.stories.module.scss';

import { useId, useState } from 'react';
import {
  HiOutlineArchiveBox,
  HiOutlineBolt,
  HiOutlineEnvelope,
  HiOutlineChevronRight,
  HiOutlineEllipsisHorizontal,
  HiOutlineTrash,
  HiOutlineTruck,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { ConfirmProvider, useConfirm } from './Confirm';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import {
  ListGroup,
  type ListGroupAppearance,
  ListGroupItem,
  type ListGroupItemAction,
} from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  jsx,
  Playground as PlaygroundLayout,
  Toggles,
} from './storybook/Playground';
import { Switch } from './Switch';

/**
 * With only children, each row is a line of text. Use it for short, simple
 * lists, like the opening hours of a shop. For richer rows, use `title`,
 * `description`, `start` and `end` as in the stories below.
 */
export function PlainRows() {
  return (
    <ListGroup style={{ maxWidth: 480 }} aria-label="Opening hours">
      <ListGroupItem>Monday to Friday: 07:00 to 18:00</ListGroupItem>
      <ListGroupItem>Saturday: 08:00 to 16:00</ListGroupItem>
      <ListGroupItem>Sunday: closed</ListGroupItem>
    </ListGroup>
  );
}

/**
 * `flush` drops the outer border, so the list can sit inside a `Card` or a
 * `Panel`. The dividers reach the edges, and the text lines up with the
 * title.
 */
export function InsideCardAndPanel() {
  const rows = (
    <ListGroup flush>
      <ListGroupItem title="Orders" end={<Badge>12</Badge>} />
      <ListGroupItem title="Products" end={<Badge>48</Badge>} />
      <ListGroupItem title="Members" end={<Badge>3</Badge>} />
    </ListGroup>
  );

  return (
    <div
      style={{
        display: 'grid',
        gap: 'var(--spacing-l)',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        alignItems: 'start',
      }}
    >
      <Card title="In a Card" description="Your shop this week.">
        {rows}
      </Card>
      <Panel>
        <h3 className="dmk-text-headline dmk-margin-bottom-xs">In a Panel</h3>
        {rows}
      </Panel>
      <Panel elevation="1">
        <ListGroup
          flush
          header="With a header"
          footer="The header lines up with the text."
        >
          <ListGroupItem title="Invoices" end={<Badge>5</Badge>} />
          <ListGroupItem title="Refunds" end={<Badge>1</Badge>} />
        </ListGroup>
      </Panel>
    </div>
  );
}

/**
 * `start`, `title`, `description` and `end` lay out a row with an icon or
 * avatar, two lines of text, and a value or a button.
 */
export function RichItems() {
  return (
    <ListGroup style={{ maxWidth: 480 }}>
      <ListGroupItem
        start={<Avatar name="Kari Nordmann" size={40} aria-hidden />}
        title="Kari Nordmann"
        description="kari@example.com"
        end={<Badge pill>Owner</Badge>}
      />
      <ListGroupItem
        start={<Avatar name="Ola Hansen" size={40} aria-hidden />}
        title="Ola Hansen"
        description="Invited 2 days ago"
        end={
          <Button
            variant="text"
            size="s"
            icon={<HiOutlineEllipsisHorizontal />}
            aria-label="More for Ola Hansen"
          />
        }
      />
    </ListGroup>
  );
}

/**
 * A `LinkOverlay` in the title makes the whole row a link. The button at the
 * end still works on its own.
 */
export function ClickableRows() {
  const activities = [
    { id: 1, name: 'Morning run', meta: 'Today · 10.2 km', pace: '5:07 /km' },
    { id: 2, name: 'Intervals', meta: 'Yesterday · 8.0 km', pace: '4:31 /km' },
    { id: 3, name: 'Long run', meta: 'Sunday · 21.1 km', pace: '5:32 /km' },
  ];

  return (
    <ListGroup style={{ maxWidth: 480 }}>
      {activities.map((activity) => (
        <ListGroupItem
          key={activity.id}
          start={<HiOutlineBolt aria-hidden size={24} />}
          title={
            <LinkOverlay href={`#activity-${activity.id}`}>
              {activity.name}
            </LinkOverlay>
          }
          description={activity.meta}
          end={
            <>
              <strong>{activity.pace}</strong>
              <HiOutlineChevronRight aria-hidden />
            </>
          }
        />
      ))}
    </ListGroup>
  );
}

interface ChecklistItem {
  id: number;
  name: string;
  done: boolean;
}

function ChecklistRow({
  item,
  onChange,
  onRemove,
}: {
  item: ChecklistItem;
  onChange: (done: boolean) => void;
  onRemove: () => void;
}) {
  const id = useId();
  return (
    <ListGroupItem
      start={
        <Checkbox
          id={id}
          checked={item.done}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      }
      title={
        <LinkOverlay
          as="label"
          htmlFor={id}
          style={item.done ? { textDecoration: 'line-through' } : undefined}
        >
          {item.name}
        </LinkOverlay>
      }
      end={
        <Button
          variant="text"
          intent="danger"
          size="s"
          icon={<HiOutlineTrash />}
          aria-label={`Remove ${item.name}`}
          onClick={onRemove}
        />
      }
    />
  );
}

/**
 * A checklist, like a shopping list. A `LinkOverlay` can be a `label` for the checkbox, so a tap anywhere on
 * the row checks it. The remove button still works on its own.
 */
export function Checklist() {
  const [items, setItems] = useState<ChecklistItem[]>([
    { id: 1, name: 'Milk', done: false },
    { id: 2, name: 'Bread', done: true },
    { id: 3, name: 'Coffee', done: false },
  ]);

  return (
    <ListGroup style={{ maxWidth: 480 }}>
      {items.map((item) => (
        <ChecklistRow
          key={item.id}
          item={item}
          onChange={(done) =>
            setItems((current) =>
              current.map((i) => (i.id === item.id ? { ...i, done } : i)),
            )
          }
          onRemove={() =>
            setItems((current) => current.filter((i) => i.id !== item.id))
          }
        />
      ))}
    </ListGroup>
  );
}

/**
 * Webhook endpoints in a settings page. A secret has no spaces, and wraps
 * in the row instead of making the page scroll sideways on a phone.
 */
export function Webhooks() {
  return (
    <ListGroup style={{ maxWidth: 480 }}>
      <ListGroupItem
        title="Payments"
        description="Signing secret whsec_7f3c9a1e2b4d4f6a8c0e1d2f3a4b5c6d7e8f9a0b"
        end={<Badge intent="success">Active</Badge>}
      />
      <ListGroupItem
        title="Shipping"
        description="Signing secret whsec_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b"
        end={<Badge>Paused</Badge>}
      />
    </ListGroup>
  );
}

/**
 * `appearance="grouped"` is the look of the lists in iOS. Set it for the
 * whole app with `createTheme({ listGroup: { appearance: 'grouped' } })`.
 */
export function Grouped() {
  const [appearance, setAppearance] = useState<ListGroupAppearance>('grouped');
  const [chevron, setChevron] = useState(true);
  const [marker, setMarker] = useState(true);
  const [header, setHeader] = useState(true);

  const code = `${jsx('ListGroup', [
    appearance === 'grouped' && 'appearance="grouped"',
    header && 'header="Waiting for you"',
    header && 'headerCount={2}',
    header && 'footer="Orders are sent before 16:00."',
  ])}

${jsx('ListGroupItem', [
  'title={<LinkOverlay href="#order-1042">Order 1042</LinkOverlay>}',
  'description="The address is missing"',
  marker && 'marker="warning"',
  chevron && 'chevron',
])}`;

  return (
    <>
      <Intro>
        A heading over the card says what the rows are, and a note under it
        explains. The arrow is for rows that open a page. The bar at the start
        is for a row that needs the user, and the text says why.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Appearance">
              <Toggles
                name="appearance"
                value={appearance}
                onChange={setAppearance}
                options={[
                  ['grouped', 'Grouped'],
                  ['default', 'Default'],
                ]}
              />
            </Control>
            <Switch
              checked={header}
              onChange={(e) => setHeader(e.currentTarget.checked)}
            >
              Header and footer
            </Switch>
            <Switch
              checked={chevron}
              onChange={(e) => setChevron(e.currentTarget.checked)}
            >
              Chevron
            </Switch>
            <Switch
              checked={marker}
              onChange={(e) => setMarker(e.currentTarget.checked)}
            >
              Marker
            </Switch>
          </>
        }
      >
        <div className={styles.page}>
          <ListGroup
            appearance={appearance}
            aria-label={header ? undefined : 'Waiting for you'}
            header={header && 'Waiting for you'}
            headerCount={2}
            footer={header && 'Orders are sent before 16:00.'}
          >
            <ListGroupItem
              start={<HiOutlineTruck aria-hidden size={22} />}
              title={<LinkOverlay href="#order-1042">Order 1042</LinkOverlay>}
              description="The address is missing"
              marker={marker ? 'warning' : undefined}
              chevron={chevron}
            />
            <ListGroupItem
              start={<HiOutlineEnvelope aria-hidden size={22} />}
              title={<LinkOverlay href="#message-7">Kari Nordmann</LinkOverlay>}
              description="Can I change the size?"
              end={<Badge>New</Badge>}
              chevron={chevron}
            />
          </ListGroup>
        </div>
      </PlaygroundLayout>
    </>
  );
}

const startMessages = [
  { id: 1, from: 'Kari Nordmann', text: 'Can I change the size?' },
  { id: 2, from: 'Ola Hansen', text: 'Thank you, it fits well.' },
  { id: 3, from: 'Nora Berg', text: 'When is the order sent?' },
  { id: 4, from: 'Emil Lie', text: 'The box was open when it came.' },
];

function Messages() {
  const [messages, setMessages] = useState(startMessages);
  const [unread, setUnread] = useState([1, 3]);
  const confirm = useConfirm();

  const remove = (id: number) =>
    setMessages((current) => current.filter((message) => message.id !== id));

  const actionsFor = ({
    id,
    from,
  }: (typeof startMessages)[number]): ListGroupItemAction[] => [
    {
      id: 'read',
      label: unread.includes(id) ? 'Read' : 'Unread',
      icon: <HiOutlineEnvelope />,
      onSelect: () =>
        setUnread((current) =>
          current.includes(id)
            ? current.filter((x) => x !== id)
            : [...current, id],
        ),
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <HiOutlineTrash />,
      intent: 'danger',
      onSelect: async () => {
        const isSure = await confirm({
          title: `Delete the message from ${from}?`,
          confirmLabel: 'Delete',
          intent: 'danger',
        });
        if (isSure) {
          remove(id);
        }
      },
    },
    {
      id: 'archive',
      label: 'Archive',
      icon: <HiOutlineArchiveBox />,
      intent: 'none',
      fullSwipe: true,
      onSelect: () => remove(id),
    },
  ];

  return (
    <Stack spacing="m" className={styles.page}>
      <ListGroup
        appearance="grouped"
        header="Messages"
        headerCount={messages.length}
        footer="Swipe a row, hold it, or right click it."
      >
        {messages.map((message) => (
          <ListGroupItem
            key={message.id}
            title={
              <LinkOverlay href={`#message-${message.id}`}>
                {message.from}
              </LinkOverlay>
            }
            description={message.text}
            end={unread.includes(message.id) && <Badge>New</Badge>}
            chevron
            actions={actionsFor(message)}
          />
        ))}
      </ListGroup>
      {messages.length < startMessages.length && (
        <Button variant="outlined" onClick={() => setMessages(startMessages)}>
          Get the messages back
        </Button>
      )}
    </Stack>
  );
}

/**
 * On a phone, swipe a row to the left for its actions, or hold it for a menu.
 * A long swipe archives it at once. With a mouse, right click the row. With a
 * keyboard, press Tab after the link of the row to get to its menu.
 *
 * Delete asks first, and that is the app's own `useConfirm` in `onSelect`.
 */
export function RowActions() {
  return (
    <ConfirmProvider>
      <Messages />
    </ConfirmProvider>
  );
}

/**
 * In a `MobileNavigationStack` the row that opened a page stays lit under
 * it, and fades when the user comes back. So the user sees where they were.
 */
export function OpensAPage() {
  const [city, setCity] = useState<string>();
  const back = () => setCity(undefined);

  return (
    <MobileNavigationStack
      className={styles.phone}
      onBack={back}
      views={[
        {
          key: 'cities',
          content: (
            <div className={styles.page}>
              <ListGroup appearance="grouped" header="Trips">
                {['Bergen', 'Kyoto', 'Lisbon'].map((name) => (
                  <ListGroupItem
                    key={name}
                    title={
                      <LinkOverlay as="button" onClick={() => setCity(name)}>
                        {name}
                      </LinkOverlay>
                    }
                    chevron
                  />
                ))}
              </ListGroup>
            </div>
          ),
        },
        ...(city
          ? [
              {
                key: city,
                content: (
                  <Stack spacing="m" className={styles.page}>
                    <h3 className="dmk-text-headline">{city}</h3>
                    <Button variant="outlined" onClick={back}>
                      Back to the trips
                    </Button>
                  </Stack>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}
