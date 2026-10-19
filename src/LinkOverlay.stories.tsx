import { useId, useState } from 'react';
import {
  HiOutlineBookmark,
  HiOutlineCalendarDays,
  HiOutlineChevronRight,
  HiOutlineEllipsisHorizontal,
  HiOutlineMapPin,
  HiOutlineTruck,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import { DropdownMenu } from './DropdownMenu';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Modal, useModal } from './Modal';
import { Money } from './Money';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import image from './storybook/test.png';
import { Switch } from './Switch';
import { VisuallyHidden } from './VisuallyHidden';

export const category = 'layout';

export function Playground() {
  const [box, setBox] = useState<'card' | 'row'>('card');
  const [button, setButton] = useState(true);
  const [saved, setSaved] = useState(false);
  const [clicks, setClicks] = useState(0);

  const link =
    '<LinkOverlay href="/events/17">Midnight run in Bergen</LinkOverlay>';
  const save = 'end={<Button>Save</Button>}';
  const code =
    box === 'card'
      ? jsx('Card', [
          `title={${link}}`,
          'description="Fri 7 Nov · 10 km"',
          button && save.replace('end', 'actions'),
        ])
      : jsx('ListGroupItem', [
          `title={${link}}`,
          'description="Fri 7 Nov · 10 km"',
          button && save,
        ]);

  const title = (
    <LinkOverlay
      href="#midnight-run"
      onClick={(e) => {
        e.preventDefault();
        setClicks((count) => count + 1);
      }}
    >
      Midnight run in Bergen
    </LinkOverlay>
  );
  const saveButton = (
    <Button
      variant={saved ? 'contained' : 'outlined'}
      size="s"
      aria-pressed={saved}
      onClick={() => setSaved((value) => !value)}
    >
      <span className="dmk-text-with-icon">
        <HiOutlineBookmark aria-hidden /> {saved ? 'Saved' : 'Save'}
      </span>
    </Button>
  );

  return (
    <>
      <Intro>
        A LinkOverlay makes a whole <code>Card</code> or{' '}
        <code>ListGroupItem</code> clickable. Put it around the title, so the
        link has a good name for screen readers. Other buttons and links in the
        same box sit above it and still work.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Inside">
              <Toggles
                name="box"
                value={box}
                onChange={setBox}
                options={[
                  ['card', 'Card'],
                  ['row', 'ListGroupItem'],
                ]}
              />
            </Control>
            <Switch
              checked={button}
              onChange={(e) => setButton(e.currentTarget.checked)}
            >
              A button in the box
            </Switch>
            <p className="dmk-text-footnote dmk-text-muted">
              The link was clicked {clicks} {clicks === 1 ? 'time' : 'times'}.
              Click anywhere on the box, then on the button.
            </p>
          </>
        }
      >
        <div style={{ maxWidth: 360 }}>
          {box === 'card' ? (
            <Card
              title={title}
              description="Fri 7 Nov · 10 km"
              actions={button ? saveButton : undefined}
            />
          ) : (
            <ListGroup>
              <ListGroupItem
                title={title}
                description="Fri 7 Nov · 10 km"
                end={button ? saveButton : undefined}
              />
            </ListGroup>
          )}
        </div>
      </PlaygroundLayout>
    </>
  );
}

const EVENTS = [
  {
    id: 1,
    name: 'Holmenkollstafetten',
    date: 'Sat 9 May',
    place: 'Oslo',
    spots: 24,
  },
  {
    id: 2,
    name: 'Fjellmaraton Hemsedal',
    date: 'Sat 22 Aug',
    place: 'Hemsedal',
    spots: 0,
  },
  {
    id: 3,
    name: 'Midnattsolmaraton',
    date: 'Sat 20 Jun',
    place: 'Tromsø',
    spots: 112,
  },
];

/** Event cards. A tap on the card opens the event, and the Save button saves it without opening it. */
export function ClickableCards() {
  const [saved, setSaved] = useState<number[]>([3]);

  return (
    <Grid as="ul" minItemWidth={220}>
      {EVENTS.map((event) => {
        const isSaved = saved.includes(event.id);
        return (
          <li key={event.id} style={{ display: 'flex' }}>
            <Card
              media={
                <img src={image} alt="" style={{ aspectRatio: '16 / 9' }} />
              }
              eyebrow={
                <span className="dmk-text-with-icon">
                  <HiOutlineCalendarDays aria-hidden /> {event.date}
                </span>
              }
              title={
                <LinkOverlay href={`#event-${event.id}`}>
                  {event.name}
                </LinkOverlay>
              }
              description={
                <span className="dmk-text-with-icon">
                  <HiOutlineMapPin aria-hidden /> {event.place}
                </span>
              }
              actions={
                <>
                  {event.spots === 0 ? (
                    <Badge intent="danger">Full</Badge>
                  ) : (
                    <Badge intent="success">{event.spots} spots left</Badge>
                  )}
                  <Button
                    variant="text"
                    size="s"
                    className="dmk-margin-left-auto"
                    aria-label={`Save ${event.name}`}
                    aria-pressed={isSaved}
                    onClick={() =>
                      setSaved((ids) =>
                        isSaved
                          ? ids.filter((id) => id !== event.id)
                          : [...ids, event.id],
                      )
                    }
                  >
                    <HiOutlineBookmark
                      aria-hidden
                      style={{ fill: isSaved ? 'currentColor' : 'none' }}
                    />
                  </Button>
                </>
              }
            />
          </li>
        );
      })}
    </Grid>
  );
}

const ORDERS = [
  {
    id: 10432,
    customer: 'Ingrid Solberg',
    total: 1249,
    status: 'New',
  },
  {
    id: 10431,
    customer: 'Magnus Haugen',
    total: 349,
    status: 'Sent',
  },
  {
    id: 10430,
    customer: 'Sofie Berg',
    total: 2798,
    status: 'Sent',
  },
] as const;

/** Rows in an admin list. The row is a link to the order, and the menu at the end still opens. */
export function RowsWithMenus() {
  return (
    <ListGroup style={{ maxWidth: 560 }}>
      {ORDERS.map((order) => (
        <ListGroupItem
          key={order.id}
          start={<Avatar name={order.customer} size={40} aria-hidden />}
          title={
            <LinkOverlay href={`#order-${order.id}`}>
              {order.customer}
            </LinkOverlay>
          }
          description={
            <>
              Order {order.id} ·{' '}
              <Money value={order.total} fractionDigits={0} />
            </>
          }
          end={
            <>
              <Badge intent={order.status === 'New' ? 'warning' : 'none'}>
                {order.status}
              </Badge>
              <DropdownMenu
                label={
                  <>
                    <HiOutlineEllipsisHorizontal aria-hidden />
                    <VisuallyHidden as="span">
                      More for order {order.id}
                    </VisuallyHidden>
                  </>
                }
                arrow={false}
                buttonProps={{ variant: 'text' }}
                items={[
                  { label: 'Print packing slip', action: () => {} },
                  { label: 'Mark as sent', action: () => {} },
                  { label: 'Refund', action: () => {} },
                ]}
              />
            </>
          }
        />
      ))}
    </ListGroup>
  );
}

const DELIVERIES = [
  { id: 1, name: 'Posten, pick up', when: 'Thu 13 Nov', price: 79 },
  { id: 2, name: 'Home delivery, evening', when: 'Wed 12 Nov', price: 149 },
];

/** With `as="button"` the row does something on the page instead of going to a new one, like opening a Modal. */
export function AsButton() {
  const modal = useModal();
  const [selected, setSelected] = useState(DELIVERIES[0]);

  return (
    <>
      <ListGroup style={{ maxWidth: 420 }}>
        {DELIVERIES.map((delivery) => (
          <ListGroupItem
            key={delivery.id}
            start={<HiOutlineTruck aria-hidden size={24} />}
            title={
              <LinkOverlay
                as="button"
                onClick={() => {
                  setSelected(delivery);
                  modal.open();
                }}
              >
                {delivery.name}
              </LinkOverlay>
            }
            description={delivery.when}
            end={
              <>
                <Money value={delivery.price} fractionDigits={0} />
                <HiOutlineChevronRight aria-hidden />
              </>
            }
          />
        ))}
      </ListGroup>
      {modal.isOpen && (
        <Modal title={selected.name} onDismiss={modal.dismiss}>
          <Stack spacing="l">
            <DescriptionList>
              <DescriptionItem label="Arrives">{selected.when}</DescriptionItem>
              <DescriptionItem label="Price">
                <Money value={selected.price} fractionDigits={0} />
              </DescriptionItem>
            </DescriptionList>
            <Button onClick={modal.dismiss}>Choose this delivery</Button>
          </Stack>
        </Modal>
      )}
    </>
  );
}

const PACKING_LIST = [
  'Sleeping bag',
  'Head torch',
  'Wool socks',
  'Map of Jotunheimen',
];

function PackingRow({ name }: { name: string }) {
  const id = useId();
  const [packed, setPacked] = useState(false);
  return (
    <ListGroupItem
      start={
        <Checkbox
          id={id}
          checked={packed}
          onChange={(e) => setPacked(e.currentTarget.checked)}
        />
      }
      title={
        <LinkOverlay as="label" htmlFor={id}>
          {name}
        </LinkOverlay>
      }
      end={
        <Button as="a" href={`#buy-${name}`} variant="text" size="s">
          Buy
        </Button>
      }
    />
  );
}

/** With `as="label"` the overlay is the label of a checkbox, so a tap anywhere on the row checks it. */
export function CheckboxRows() {
  return (
    <ListGroup style={{ maxWidth: 420 }}>
      {PACKING_LIST.map((name) => (
        <PackingRow key={name} name={name} />
      ))}
    </ListGroup>
  );
}
