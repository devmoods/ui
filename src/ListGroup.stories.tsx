import { useState } from 'react';
import {
  HiOutlineBolt,
  HiOutlineChevronRight,
  HiOutlineEllipsisHorizontal,
  HiOutlineTrash,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';

export function Basic() {
  return (
    <ListGroup>
      <ListGroupItem>Hello</ListGroupItem>
      <ListGroupItem>World</ListGroupItem>
    </ListGroup>
  );
}

export function InsidePanel() {
  return (
    <Panel padding="none" elevation="1">
      <ListGroup flush>
        <ListGroupItem>Hello</ListGroupItem>
        <ListGroupItem>World</ListGroupItem>
      </ListGroup>
    </Panel>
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
        start={<Avatar name="Kari Nordmann" size={40} />}
        title="Kari Nordmann"
        description="kari@example.com"
        end={<Badge pill>Owner</Badge>}
      />
      <ListGroupItem
        start={<Avatar name="Ola Hansen" size={40} />}
        title="Ola Hansen"
        description="Invited 2 days ago"
        end={
          <Button variant="text" size="s" aria-label="More for Ola Hansen">
            <HiOutlineEllipsisHorizontal aria-hidden />
          </Button>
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

/** A checklist, like a shopping list. */
export function Checklist() {
  const [items, setItems] = useState([
    { id: 1, name: 'Milk', done: false },
    { id: 2, name: 'Bread', done: true },
    { id: 3, name: 'Coffee', done: false },
  ]);

  return (
    <ListGroup style={{ maxWidth: 480 }}>
      {items.map((item) => (
        <ListGroupItem
          key={item.id}
          start={
            <Checkbox
              aria-label={item.name}
              checked={item.done}
              onChange={(e) => {
                const done = e.currentTarget.checked;
                setItems((current) =>
                  current.map((i) => (i.id === item.id ? { ...i, done } : i)),
                );
              }}
            />
          }
          title={
            <span style={item.done ? { textDecoration: 'line-through' } : {}}>
              {item.name}
            </span>
          }
          end={
            <Button
              variant="text"
              intent="danger"
              size="s"
              aria-label={`Remove ${item.name}`}
              onClick={() =>
                setItems((current) => current.filter((i) => i.id !== item.id))
              }
            >
              <HiOutlineTrash aria-hidden />
            </Button>
          }
        />
      ))}
    </ListGroup>
  );
}
