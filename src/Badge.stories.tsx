import { useState } from 'react';
import {
  HiOutlineBell,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineExclamationTriangle,
  HiOutlineInbox,
  HiOutlineShoppingBag,
  HiOutlineUsers,
} from 'react-icons/hi2';

import {
  Badge,
  type BadgeIntent,
  type BadgeVariant,
  NotificationBadge,
} from './Badge';
import { Button } from './Button';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { Table, TableContainer } from './Table';

const LABELS: Record<BadgeIntent, string> = {
  success: 'Paid',
  warning: 'Due soon',
  danger: 'Overdue',
  none: 'Draft',
};

export function Playground() {
  const [intent, setIntent] = useState<BadgeIntent>('success');
  const [variant, setVariant] = useState<BadgeVariant>('solid');
  const [pill, setPill] = useState(false);
  const [uppercase, setUppercase] = useState(true);
  // A tinted badge keeps the case without the prop.
  const isDefaultCase = uppercase === (variant === 'solid');

  const changeVariant = (next: BadgeVariant) => {
    setVariant(next);
    setUppercase(next === 'solid');
  };

  const code = jsx(
    'Badge',
    [
      variant !== 'solid' && `variant="${variant}"`,
      intent !== 'none' && `intent="${intent}"`,
      pill && 'pill',
      !isDefaultCase && (uppercase ? 'uppercase' : 'uppercase={false}'),
    ],
    LABELS[intent],
  );

  return (
    <>
      <Intro>
        A Badge is a short label for a status or a count: paid, overdue, new,
        12. Keep the text to one or two words. The text is in capitals; set{' '}
        <code>uppercase={'{false}'}</code> to keep it as you wrote it. A tinted
        badge is quieter, and keeps the case by default. Use{' '}
        <code>NotificationBadge</code> to put a count on an icon.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Variant">
              <Toggles
                name="variant"
                value={variant}
                onChange={changeVariant}
                options={[
                  ['solid', 'Solid'],
                  ['tinted', 'Tinted'],
                ]}
              />
            </Control>
            <Control label="Intent">
              <Toggles
                name="intent"
                wrap
                value={intent}
                onChange={setIntent}
                options={[
                  ['success', 'Success'],
                  ['warning', 'Warning'],
                  ['danger', 'Danger'],
                  ['none', 'None'],
                ]}
              />
            </Control>
            <Switch
              checked={pill}
              onChange={(e) => setPill(e.currentTarget.checked)}
            >
              Pill
            </Switch>
            <Switch
              checked={uppercase}
              onChange={(e) => setUppercase(e.currentTarget.checked)}
            >
              Uppercase
            </Switch>
          </>
        }
      >
        <Badge
          variant={variant}
          intent={intent}
          pill={pill}
          uppercase={uppercase}
        >
          {LABELS[intent]}
        </Badge>
      </PlaygroundLayout>
    </>
  );
}

type InvoiceStatus = 'paid' | 'sent' | 'overdue' | 'draft';

const STATUS: Record<InvoiceStatus, { label: string; intent: BadgeIntent }> = {
  paid: { label: 'Paid', intent: 'success' },
  sent: { label: 'Sent', intent: 'warning' },
  overdue: { label: 'Overdue', intent: 'danger' },
  draft: { label: 'Draft', intent: 'none' },
};

const INVOICES: {
  id: number;
  customer: string;
  due: string;
  amount: number;
  status: InvoiceStatus;
}[] = [
  {
    id: 2024118,
    customer: 'Fjellstua Bakeri AS',
    due: '1 Nov',
    amount: 12500,
    status: 'sent',
  },
  {
    id: 2024117,
    customer: 'Nordlys Sykkel',
    due: '15 Oct',
    amount: 4380,
    status: 'overdue',
  },
  {
    id: 2024116,
    customer: 'Bryggen Kaffe',
    due: '10 Oct',
    amount: 8900,
    status: 'paid',
  },
  {
    id: 2024115,
    customer: 'Hagen Snekkeri',
    due: '–',
    amount: 21750,
    status: 'draft',
  },
];

/**
 * Invoice status in a table. One color per status, and the same word every
 * time, so the user can scan the list. Status comes early, so it is seen
 * on phones before the table scrolls.
 */
export function InvoiceStatus() {
  return (
    <TableContainer>
      <Table
        caption="Invoices"
        items={INVOICES}
        renderHeaderRow={() => (
          <tr>
            <th>Invoice</th>
            <th>Status</th>
            <th>Customer</th>
            <th>Due</th>
            <th data-align="right">Amount</th>
          </tr>
        )}
        renderRow={(invoice) => (
          <tr key={invoice.id}>
            <td>
              <a href={`#invoice-${invoice.id}`}>#{invoice.id}</a>
            </td>
            <td>
              <Badge intent={STATUS[invoice.status].intent}>
                {STATUS[invoice.status].label}
              </Badge>
            </td>
            <td>{invoice.customer}</td>
            <td>{invoice.due}</td>
            <td data-align="right">
              <Money value={invoice.amount} />
            </td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

const NAV = [
  { label: 'Inbox', icon: HiOutlineInbox, count: 12, href: '#inbox' },
  { label: 'Orders', icon: HiOutlineShoppingBag, count: 3, href: '#orders' },
  { label: 'Customers', icon: HiOutlineUsers, count: 0, href: '#customers' },
];

/**
 * Counts on nav items, as a pill at the end of each row. Rows with nothing
 * new have no badge. `LinkOverlay` makes the whole row a link.
 */
export function NavCounts() {
  return (
    <Panel padding="s" style={{ maxWidth: 300 }}>
      <nav aria-label="Main">
        <ListGroup flush>
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <ListGroupItem
                key={item.label}
                start={<Icon aria-hidden size={20} />}
                title={<LinkOverlay href={item.href}>{item.label}</LinkOverlay>}
                end={
                  item.count > 0 ? (
                    <Badge
                      pill
                      intent={item.label === 'Orders' ? 'danger' : 'none'}
                    >
                      {item.count}
                      <span className="dmk-visually-hidden"> new</span>
                    </Badge>
                  ) : undefined
                }
              />
            );
          })}
        </ListGroup>
      </nav>
    </Panel>
  );
}

/**
 * A count on an icon button. Screen readers hear the badge as "4 new", or
 * "New" with `dot`. An icon button still needs a name, and a name from
 * `aria-label` replaces what is inside, so say the count there too. Above
 * `max` it shows "9+".
 */
export function NotificationCounts() {
  const [unread, setUnread] = useState(4);
  const messages = 14;

  return (
    <Stack horizontal spacing="l" alignItems="center">
      <Button
        variant="text"
        aria-label={`Notifications, ${unread} unread`}
        onClick={() => setUnread(0)}
        style={{ minWidth: 44, minHeight: 44 }}
      >
        <NotificationBadge count={unread}>
          <HiOutlineBell aria-hidden size={24} />
        </NotificationBadge>
      </Button>
      <Button
        variant="text"
        aria-label={
          messages > 9 ? 'Messages, 9+ unread' : `Messages, ${messages} unread`
        }
        style={{ minWidth: 44, minHeight: 44 }}
      >
        <NotificationBadge count={messages} max={9}>
          <HiOutlineChatBubbleLeftRight aria-hidden size={24} />
        </NotificationBadge>
      </Button>
      <Button
        variant="text"
        aria-label="Orders, new orders waiting"
        style={{ minWidth: 44, minHeight: 44 }}
      >
        <NotificationBadge count={1} dot>
          <HiOutlineShoppingBag aria-hidden size={24} />
        </NotificationBadge>
      </Button>
      {unread === 0 && (
        <Button variant="outlined" onClick={() => setUnread(4)}>
          Get new notifications
        </Button>
      )}
    </Stack>
  );
}

/** Statuses in a shopping list and a running app, next to the text. */
export function InLists() {
  return (
    <Panel style={{ maxWidth: 520 }}>
      <ListGroup flush>
        <ListGroupItem
          title="Oat milk, 1 l"
          description="Coop Extra, Grünerløkka"
          end={<Badge intent="warning">2 left</Badge>}
        />
        <ListGroupItem
          title="Tomatoes, 500 g"
          description="Coop Extra, Grünerløkka"
          end={<Badge intent="danger">Sold out</Badge>}
        />
        <ListGroupItem
          title="Morning run"
          description="10.2 km · 5:07 /km"
          end={
            <Badge intent="success" pill>
              Best
            </Badge>
          }
        />
        <ListGroupItem
          title="Intervals"
          description="6 × 1 km, Thursday"
          end={<Badge pill>Planned</Badge>}
        />
      </ListGroup>
    </Panel>
  );
}

/**
 * Tinted badges are quiet, so a row can have more than one. They have room
 * for an icon, and a long text wraps. A color in `style` changes both the text
 * and the tint. Check that it is readable in your themes.
 */
export function Tinted() {
  return (
    <Panel style={{ maxWidth: 520 }}>
      <ListGroup flush>
        <ListGroupItem
          title="Fix the login page"
          description={
            <Stack as="span" horizontal spacing="xs" wrap>
              <Badge variant="tinted" intent="success">
                <HiOutlineCheckCircle aria-hidden />
                Approved
              </Badge>
              <Badge variant="tinted">#432</Badge>
            </Stack>
          }
        />
        <ListGroupItem
          title="Faster search"
          description={
            <Stack as="span" horizontal spacing="xs" wrap>
              <Badge variant="tinted" intent="warning">
                <HiOutlineClock aria-hidden />
                Waits for review
              </Badge>
              <Badge variant="tinted" intent="danger">
                <HiOutlineExclamationTriangle aria-hidden />2 tests failed
              </Badge>
            </Stack>
          }
        />
      </ListGroup>
    </Panel>
  );
}
