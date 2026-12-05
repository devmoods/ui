import { useMemo, useState } from 'react';

import {
  PaginationControls,
  usePaginationControls,
} from './PaginationControls';
import { Table, TableContainer } from './Table';

import { Avatar } from '../Avatar';
import { Badge, type BadgeIntent } from '../Badge';
import { Card } from '../Card';
import { formatDate } from '../format';
import { Stack } from '../Layout';
import { LinkOverlay } from '../LinkOverlay';
import { ListGroup, ListGroupItem } from '../ListGroup';
import { Money } from '../Money';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from '../storybook/Playground';
import { Switch } from '../Switch';

const CUSTOMERS = [
  'Ingrid Solberg',
  'Magnus Haugen',
  'Sofie Berg',
  'Jonas Lie',
  'Emma Nilsen',
  'Henrik Dahl',
  'Nora Bakken',
  'Kristian Moen',
  'Thea Strand',
  'Lars Eide',
  'Ida Lunde',
  'Sander Aas',
];

const STATUSES = [
  { label: 'New', intent: 'warning' },
  { label: 'Packed', intent: 'none' },
  { label: 'Sent', intent: 'success' },
] as const satisfies readonly { label: string; intent: BadgeIntent }[];

interface Order {
  id: number;
  customer: string;
  total: number;
  status: (typeof STATUSES)[number];
  date: Date;
}

// The same orders every time, so the story does not change on reload.
const ORDERS: Order[] = Array.from({ length: 137 }, (_, index) => ({
  id: 10_500 - index,
  customer: CUSTOMERS[(index * 7) % CUSTOMERS.length],
  total: 149 + ((index * 389) % 3200),
  status: STATUSES[index < 6 ? 0 : index < 14 ? 1 : 2],
  date: new Date(2026, 9, 19 - Math.floor(index / 4), 12),
}));

export function Playground() {
  const [total, setTotal] = useState<'8' | '137' | '2400'>('137');
  const [limits, setLimits] = useState<'default' | 'small'>('default');
  const [limit, setLimit] = useState(10);
  const [page, setPage] = useState(1);

  const code = jsx('PaginationControls', [
    `total={${total}}`,
    'page={page}',
    'onPageChange={setPage}',
    'limit={limit}',
    'onLimitChange={setLimit}',
    limits === 'small' && 'limits={[5, 10, 25]}',
  ]);

  return (
    <>
      <Intro>
        PaginationControls lets the user move between pages of a long list, and
        pick how many rows a page shows. Use{' '}
        <code>usePaginationControls(total)</code> to keep the state, and its{' '}
        <code>paginate</code> function to cut out the rows of the current page.
        The user can type a page number too.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Total">
              <Toggles
                name="total"
                value={total}
                onChange={(value) => {
                  setTotal(value);
                  setPage(1);
                }}
                options={[
                  ['8', '8'],
                  ['137', '137'],
                  ['2400', '2 400'],
                ]}
              />
            </Control>
            <Control label="Page sizes">
              <Toggles
                name="limits"
                value={limits}
                onChange={(value) => {
                  setLimits(value);
                  setLimit(value === 'small' ? 5 : 10);
                  setPage(1);
                }}
                options={[
                  ['default', '10, 20, 50, 100'],
                  ['small', '5, 10, 25'],
                ]}
              />
            </Control>
          </>
        }
      >
        <PaginationControls
          total={Number(total)}
          page={page}
          onPageChange={setPage}
          limit={limit}
          onLimitChange={(value) => {
            setLimit(value);
            setPage(1);
          }}
          limits={limits === 'small' ? [5, 10, 25] : undefined}
        />
      </PlaygroundLayout>
    </>
  );
}

/** Orders in a shop admin. `usePaginationControls` keeps the page and page size, and `paginate` gives the orders on this page. */
export function OrderList() {
  const pagination = usePaginationControls(ORDERS.length);
  const orders = pagination.paginate(ORDERS);

  return (
    <Card title="Orders" style={{ maxWidth: 600 }}>
      <Stack spacing="m">
        <ListGroup flush>
          {orders.map((order) => (
            <ListGroupItem
              key={order.id}
              start={<Avatar name={order.customer} size={40} aria-hidden />}
              title={
                <LinkOverlay href={`#order-${order.id}`}>
                  {order.customer}
                </LinkOverlay>
              }
              description={`#${order.id} · ${formatDate(order.date, { format: 'd MMM' })}`}
              end={
                <Stack spacing="xxs" alignItems="flex-end">
                  <Money value={order.total} fractionDigits={0} />
                  {/* A Badge centers itself in a flex parent. */}
                  <Badge
                    intent={order.status.intent}
                    style={{ alignSelf: 'flex-end' }}
                  >
                    {order.status.label}
                  </Badge>
                </Stack>
              }
            />
          ))}
        </ListGroup>
        <PaginationControls {...pagination.props} />
      </Stack>
    </Card>
  );
}

/** In the footer of a Table. When a filter makes the list shorter, the hook moves back to the last page that exists. */
export function InTableFooter() {
  const [onlyNew, setOnlyNew] = useState(false);
  const rows = useMemo(
    () =>
      onlyNew
        ? ORDERS.filter((order) => order.status.label !== 'Sent')
        : ORDERS,
    [onlyNew],
  );
  const pagination = usePaginationControls(rows.length);

  return (
    <Stack spacing="s">
      <Switch
        checked={onlyNew}
        onChange={(e) => setOnlyNew(e.currentTarget.checked)}
      >
        Only orders not sent yet
      </Switch>
      <TableContainer>
        <Table
          caption="Orders"
          items={pagination.paginate(rows)}
          renderHeaderRow={() => (
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Status</th>
              <th data-align="right">Total</th>
            </tr>
          )}
          renderRow={(order) => (
            <tr key={order.id}>
              <td>{order.id}</td>
              <td>{order.customer}</td>
              <td>{formatDate(order.date, { format: 'd MMM' })}</td>
              <td>
                <Badge intent={order.status.intent}>{order.status.label}</Badge>
              </td>
              <td data-align="right">
                <Money value={order.total} fractionDigits={0} />
              </td>
            </tr>
          )}
          renderFooter={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns}>
                <PaginationControls {...pagination.props} />
              </td>
            </tr>
          )}
        />
      </TableContainer>
    </Stack>
  );
}
