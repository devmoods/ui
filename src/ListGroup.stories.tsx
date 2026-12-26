import { useId, useState } from 'react';
import {
  HiOutlineBolt,
  HiOutlineChevronRight,
  HiOutlineEllipsisHorizontal,
  HiOutlineTrash,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';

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
      <Panel elevation="1">{rows}</Panel>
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
