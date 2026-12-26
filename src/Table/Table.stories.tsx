import { useDeferredValue, useMemo, useState } from 'react';

import {
  PaginationControls,
  usePaginationControls,
} from './PaginationControls';
import {
  createTableSorting,
  sorted as sortItems,
  type SortKey,
  useSorting,
} from './sorting';
import {
  SmartTable,
  Table,
  TableContainer,
  type SmartTableDefinition,
  type TableProps,
} from './Table';
import { TableColumnMenu } from './TableColumnMenu';
import { TableFilterPanel } from './TableFilterPanel';
import { useTableRowSelection } from './useTableRowSelection';

import { Badge, type BadgeIntent } from '../Badge';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { DescriptionItem, DescriptionList } from '../DescriptionList';
import { formatCurrency, formatDate, formatDateTime } from '../format';
import { useInputState } from '../Input';
import { Stack } from '../Layout';
import { LinkOverlay } from '../LinkOverlay';
import { Modal } from '../Modal';
import { SearchInput } from '../SearchInput';
import { Select } from '../Select';
import { Switch } from '../Switch';
import { useQuery } from '../useQuery';
import { useStorageState } from '../useStorageState';

interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  stock: number;
  price: number;
  updatedAt: Date;
}

// The products of an outdoor shop, in four colors each.
const BASE_PRODUCTS: [name: string, category: string, price: number][] = [
  ['Merino base layer', 'Clothing', 899],
  ['Down jacket', 'Clothing', 2999],
  ['Rain jacket', 'Clothing', 1899],
  ['Fleece sweater', 'Clothing', 799],
  ['Wool socks, 3 pack', 'Clothing', 299],
  ['Trail running shoes', 'Shoes', 1599],
  ['Hiking boots', 'Shoes', 2499],
  ['Tent, 2 person', 'Camping', 3499],
  ['Sleeping bag, −10 °C', 'Camping', 2299],
  ['Sleeping pad', 'Camping', 899],
  ['Camping stove', 'Camping', 749],
  ['Headlamp, 400 lm', 'Gear', 449],
  ['Hiking poles', 'Gear', 699],
  ['Thermos, 1 l', 'Gear', 399],
  ['Water bottle, 0.75 l', 'Gear', 249],
  ['Daypack, 25 l', 'Bags', 1199],
  ['Backpack, 60 l', 'Bags', 2599],
  ['Duffel bag, 90 l', 'Bags', 1499],
  ['Ski goggles', 'Ski', 1099],
  ['Ski gloves', 'Ski', 599],
  ['Touring skis', 'Ski', 5999],
  ['Ski skins', 'Ski', 1299],
  ['Climbing harness', 'Climbing', 899],
  ['Chalk bag', 'Climbing', 249],
  ['Climbing shoes', 'Climbing', 1399],
];
const COLORS = ['Black', 'Blue', 'Green', 'Red'];
const CATEGORIES = [...new Set(BASE_PRODUCTS.map(([, category]) => category))];

// A fixed seed, so the rows are the same each time.
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const products: Product[] = (() => {
  const random = seededRandom(42);
  return BASE_PRODUCTS.flatMap(([name, category, price], i) =>
    COLORS.map((color, j) => ({
      id: i * COLORS.length + j + 1,
      name: `${name}, ${color.toLowerCase()}`,
      sku: `${category.slice(0, 3).toUpperCase()}-${1000 + i * 10 + j}`,
      category,
      stock: random() < 0.15 ? 0 : Math.floor(random() * 40),
      price,
      updatedAt: new Date(
        2026,
        Math.floor(random() * 11),
        1 + Math.floor(random() * 28),
        8 + Math.floor(random() * 9),
        Math.floor(random() * 4) * 15,
      ),
    })),
  );
})();

const productSorting = createTableSorting<Product>();

/**
 * The product list of a shop admin, built from `Table` and hooks, so you
 * choose every part. Search, the filter panel and sorting change the list,
 * and `PaginationControls` cuts out one page. Click a header to sort, and
 * Shift-click another one to sort by both. On a phone the table scrolls
 * sideways: the name column is `data-sticky`, so it stays in view, and the
 * page controls are under the table, not in it, so they do not scroll away.
 * A sticky cell holds a `LinkOverlay` in it, so to make the rows clickable,
 * put the link in a cell that is not sticky. A tap on the sticky cell still
 * opens it. The caption names the table for screen readers.
 */
export function ProductList() {
  const { sorted, getThProps } = useSorting(productSorting, {
    initialSortingColumns: ['name'],
  });
  const search = useInputState('');
  const query = useDeferredValue(search.value.trim().toLowerCase());
  const [inStockOnly, setInStockOnly] = useState(false);
  const [category, setCategory] = useState<string | null>(null);

  const items = useMemo(
    () =>
      sorted(
        products.filter(
          (product) =>
            (!inStockOnly || product.stock > 0) &&
            (!category || product.category === category) &&
            (!query ||
              product.name.toLowerCase().includes(query) ||
              product.sku.toLowerCase().includes(query)),
        ),
      ),
    [sorted, inStockOnly, category, query],
  );
  // A new search or filter starts on page 1.
  const pagination = usePaginationControls(items.length, {
    resetPageOn: [query, inStockOnly, category],
  });
  const filterCount = [inStockOnly, category].filter(Boolean).length;

  return (
    <Stack spacing="s">
      <Stack horizontal spacing="s" alignItems="center">
        <SearchInput
          {...search}
          aria-label="Search products"
          placeholder="Search name or SKU"
          style={{ flex: 1, maxWidth: 360 }}
        />
        <TableFilterPanel filterCount={filterCount}>
          <Stack spacing="s">
            <Switch
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.currentTarget.checked)}
            >
              In stock only
            </Switch>
            <Select
              label="Category"
              value={category ?? ''}
              onChange={(e) => setCategory(e.currentTarget.value || null)}
            >
              <option value="">All</option>
              {CATEGORIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </Stack>
        </TableFilterPanel>
      </Stack>
      <TableContainer>
        <Table
          caption="Products"
          items={pagination.paginate(items)}
          renderHeaderRow={() => (
            <tr>
              <th
                style={{ minWidth: 200 }}
                data-sticky
                {...getThProps('name', 'Name')}
              />
              <th {...getThProps('sku', 'SKU')} />
              <th {...getThProps('category', 'Category')} />
              <th data-align="right" {...getThProps('stock', 'Stock')} />
              <th data-align="right" {...getThProps('price', 'Price')} />
              <th data-align="right" {...getThProps('updatedAt', 'Updated')} />
              <th data-align="right">
                <span className="dmk-visually-hidden">Actions</span>
              </th>
            </tr>
          )}
          renderRow={(product) => (
            <tr key={product.id}>
              <td data-sticky>{product.name}</td>
              <td>{product.sku}</td>
              <td>{product.category}</td>
              <td data-align="right">
                {product.stock === 0 ? (
                  <Badge intent="danger">Sold out</Badge>
                ) : (
                  product.stock
                )}
              </td>
              <td data-align="right">
                {formatCurrency(product.price, { fractionDigits: 0 })}
              </td>
              <td data-align="right">
                {formatDate(product.updatedAt, { format: 'd MMM' })}
              </td>
              <td data-align="right">
                <Button
                  size="s"
                  variant="outlined"
                  aria-label={`Edit ${product.name}`}
                >
                  Edit
                </Button>
              </td>
            </tr>
          )}
          renderEmpty={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns}>No products match the search.</td>
            </tr>
          )}
        />
      </TableContainer>
      <PaginationControls {...pagination.props} />
    </Stack>
  );
}

/**
 * Pick rows with the checkboxes, then act on all of them at once. The
 * header checkbox picks every row, and is half checked when only some are.
 * Cancel a click in `onClickCapture` to stop a range selection or sort.
 * Archived rows leave the list, and the selection drops them.
 */
export function RowSelection() {
  const [archived, setArchived] = useState<number[]>([]);
  const items = products
    .filter((product) => !archived.includes(product.id))
    .slice(0, 6);
  const selection = useTableRowSelection(items.map((x) => `${x.id}`));

  return (
    <Stack spacing="s">
      <Stack horizontal spacing="s" alignItems="center">
        <Button
          variant="outlined"
          disabled={selection.length === 0}
          onClick={() =>
            setArchived((ids) => [
              ...ids,
              ...items.filter((x) => selection.has(x.id)).map((x) => x.id),
            ])
          }
        >
          Archive
        </Button>
        {archived.length > 0 && (
          <Button variant="text" onClick={() => setArchived([])}>
            Undo
          </Button>
        )}
      </Stack>
      <TableContainer>
        <Table
          caption="Products"
          items={items}
          renderHeaderRow={() => (
            <tr>
              <th style={{ width: 48 }}>
                <Checkbox
                  style={{ minWidth: 44 }}
                  aria-label="Select all products"
                  checked={selection.length > 0}
                  onChange={selection.toggleAll}
                  indeterminate={selection.indeterminate}
                />
              </th>
              <th>Name</th>
              <th>SKU</th>
              <th data-align="right">Stock</th>
              <th data-align="right">Price</th>
            </tr>
          )}
          renderRow={(product) => (
            <tr key={product.id}>
              <td>
                <Checkbox
                  style={{ minWidth: 44 }}
                  aria-label={`Select ${product.name}`}
                  value={product.id}
                  checked={selection.has(product.id)}
                  onChange={(e) => selection.toggle(e.currentTarget.value)}
                />
              </td>
              <td>{product.name}</td>
              <td>{product.sku}</td>
              <td data-align="right">{product.stock}</td>
              <td data-align="right">
                {formatCurrency(product.price, { fractionDigits: 0 })}
              </td>
            </tr>
          )}
          renderEmpty={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns}>No products left.</td>
            </tr>
          )}
          renderFooter={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns} className="dmk-text-muted">
                {selection.length} of {items.length} selected
              </td>
            </tr>
          )}
        />
      </TableContainer>
    </Stack>
  );
}

const columns: SmartTableDefinition<Product>[] = [
  {
    id: 'name',
    header: 'Name',
    renderCell: (row) => row.name,
    sort: (row) => row.name,
    width: 40,
  },
  {
    id: 'category',
    header: 'Category',
    renderCell: (row) => row.category,
    sort: (row) => row.category,
    width: 15,
  },
  {
    id: 'stock',
    header: 'Stock',
    renderCell: (row) => row.stock,
    sort: (row) => row.stock,
    width: 10,
    align: 'right',
  },
  {
    id: 'updatedAt',
    header: 'Updated',
    renderCell: (row) => formatDateTime(row.updatedAt),
    sort: (row) => row.updatedAt,
    width: 25,
    align: 'right',
  },
  {
    id: 'actions',
    header: <span className="dmk-visually-hidden">Actions</span>,
    renderCell: (row) => (
      <Button size="s" variant="outlined" aria-label={`Edit ${row.name}`}>
        Edit
      </Button>
    ),
    sort: false,
    width: 10,
    align: 'right',
  },
];

/**
 * SmartTable sorts and paginates the items in the browser, from a list of
 * columns. Use it when the data is already loaded and you want the
 * standard table with little code. `align` lines up numbers on the right,
 * and `sort: false` turns sorting off for a column.
 */
export const DataTable = () => {
  return (
    <TableContainer>
      <SmartTable
        caption="Products"
        columns={columns}
        items={products}
        defaultSortColumns={['-updatedAt']}
      />
    </TableContainer>
  );
};

const productColumns: SmartTableDefinition<Product>[] = [
  {
    id: 'name',
    header: 'Name',
    hideable: false,
    renderCell: (row) => row.name,
  },
  { id: 'sku', header: 'SKU', renderCell: (row) => row.sku },
  { id: 'category', header: 'Category', renderCell: (row) => row.category },
  {
    id: 'stock',
    header: 'Stock',
    renderCell: (row) => row.stock,
    align: 'right',
  },
  {
    id: 'price',
    header: 'Price',
    renderCell: (row) => formatCurrency(row.price, { fractionDigits: 0 }),
    search: false,
    align: 'right',
  },
  {
    id: 'updatedAt',
    header: 'Updated',
    renderCell: (row) => formatDate(row.updatedAt, { format: 'd MMM' }),
    align: 'right',
  },
];

/**
 * `TableColumnMenu` lets the user show and hide columns. Pass the same
 * hidden ids to `SmartTable`. Here they are saved in the browser with
 * `useStorageState`, so the choice is kept after a reload. The name column
 * has `hideable: false`, so it is always there. A hidden column is not
 * searched.
 */
export function ColumnMenu() {
  const [hidden, setHidden] = useStorageState<string[]>(
    'storybook.table.hiddenColumns',
    ['sku', 'updatedAt'],
  );
  const [query, setQuery] = useState('');

  return (
    <Stack spacing="s">
      <Stack horizontal wrap spacing="s" alignItems="flex-end">
        <SearchInput
          label="Search products"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          style={{ flex: 1, maxWidth: 360 }}
        />
        <TableColumnMenu
          columns={productColumns}
          hiddenColumns={hidden}
          onHiddenColumnsChange={setHidden}
          buttonProps={{ variant: 'outlined' }}
        />
      </Stack>
      <TableContainer>
        <SmartTable
          caption="Products"
          columns={productColumns}
          hiddenColumns={hidden}
          items={products}
          search={query}
        />
      </TableContainer>
    </Stack>
  );
}

/**
 * Pass `selectedIds` to pick rows, and show your own buttons for them. The
 * checkbox in the header picks the rows on the page. Shift and click picks
 * every row between the last click and this one. The ids are kept when you
 * go to another page, sort or search, so "3 selected" counts them all.
 * Take the ids out of the selection when the rows are gone.
 */
export function BulkActions() {
  const [archived, setArchived] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const items = products.filter((product) => !archived.includes(product.id));

  return (
    <Stack spacing="s">
      <SearchInput
        label="Search products"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      <Stack horizontal wrap spacing="s" alignItems="center">
        <Button
          variant="outlined"
          disabled={selected.length === 0}
          onClick={() => {
            setArchived((ids) => [...ids, ...selected]);
            setSelected([]);
          }}
        >
          Archive
        </Button>
        <Button
          variant="text"
          disabled={selected.length === 0}
          onClick={() => setSelected([])}
        >
          Clear selection
        </Button>
        {archived.length > 0 && (
          <Button variant="text" onClick={() => setArchived([])}>
            Undo archive
          </Button>
        )}
        <span className="dmk-text-muted" aria-live="polite">
          {selected.length} selected
        </span>
      </Stack>
      <TableContainer>
        <SmartTable
          caption="Products"
          columns={columns.slice(0, 4)}
          items={items}
          search={query}
          selectedIds={selected}
          onSelectionChange={setSelected}
        />
      </TableContainer>
    </Stack>
  );
}

const layouts: Record<string, TableProps<Product>['layout']> = {
  'Cards on phones': ['cards', 'table', 'table'],
  'Always cards': 'cards',
  'Always table': 'table',
};

/**
 * `layout="cards"` shows each row as a card, so a phone does not scroll
 * sideways. The first column is the title of the card, and the other
 * values get their header as a label. A column without a text header,
 * like the edit button, gets no label. The headers become sort buttons
 * above the cards, and screen readers still read a table. Give a
 * responsive value, like `['cards', 'table', 'table']`, for cards on
 * phones only. Make the window narrow to see it switch.
 */
export function Cards() {
  const [layout, setLayout] = useState('Cards on phones');
  const [selected, setSelected] = useState<number[]>([]);

  return (
    <Stack spacing="s">
      <Select
        label="Layout"
        value={layout}
        onChange={(e) => setLayout(e.currentTarget.value)}
        style={{ maxWidth: 240 }}
      >
        {Object.keys(layouts).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </Select>
      <TableContainer>
        <SmartTable
          caption="Products"
          layout={layouts[layout]}
          columns={columns}
          items={products}
          limits={[5, 10, 25]}
          selectedIds={selected}
          onSelectionChange={setSelected}
        />
      </TableContainer>
    </Stack>
  );
}

function paginated<T>(items: T[], limit: number, page: number) {
  return {
    results: items.slice((page - 1) * limit, page * limit),
    count: items.length,
  };
}

// A fake API that sorts and paginates on the "server", and takes a while.
async function fetchProducts(
  query: { ordering: string[]; page: number; limit: number },
  signal: AbortSignal | undefined,
) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 600);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
  const ordered = sortItems(products, query.ordering as SortKey<Product>[]);
  return paginated(ordered, query.limit, query.page);
}

/**
 * Data from an API that sorts and paginates for you. `manual` makes the
 * table show the items as they are. It reports what the user picks, and
 * you load the next page. Go back to page 1 when the sorting changes.
 */
export function ServerSide() {
  const [ordering, setOrdering] = useState<string[]>(['name']);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const query = useQuery(
    (signal) => fetchProducts({ ordering, page, limit }, signal),
    [ordering, page, limit],
  );

  return (
    <TableContainer>
      <SmartTable
        manual
        caption="Products"
        columns={columns}
        items={query.data?.results ?? null}
        total={query.data?.count}
        isPending={query.loading}
        sortColumns={ordering}
        onSortChange={(next) => {
          setOrdering(next);
          setPage(1);
        }}
        page={page}
        onPageChange={setPage}
        limit={limit}
        onLimitChange={setLimit}
        renderEmpty={({ numColumns }) => (
          <tr>
            <td colSpan={numColumns}>No products</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

interface Order {
  id: number;
  customer: string;
  status: keyof typeof ORDER_STATUS;
  amount: number;
  createdAt: Date;
}

const FIRST_NAMES = ['Ingrid', 'Magnus', 'Sofie', 'Jonas', 'Emma', 'Henrik'];
const LAST_NAMES = ['Solberg', 'Haugen', 'Berg', 'Lie', 'Nilsen', 'Dahl'];
const ORDER_STATUS = {
  open: { label: 'Open', intent: 'none' },
  paid: { label: 'Paid', intent: 'success' },
  late: { label: 'Late', intent: 'danger' },
  refunded: { label: 'Refunded', intent: 'warning' },
} satisfies Record<string, { label: string; intent: BadgeIntent }>;
const STATUS_KEYS = Object.keys(ORDER_STATUS) as Order['status'][];

function makeOrders(count: number): Order[] {
  const random = seededRandom(7);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  return Array.from({ length: count }, (_, i) => ({
    id: 100_000 + i,
    customer: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    status: pick(STATUS_KEYS),
    amount: Math.round(random() * 500_000) / 100,
    createdAt: new Date(Date.UTC(2024, 0, 1) + Math.floor(random() * 6e10)),
  }));
}

// Made once and kept, as it takes a while. Coming back to the page is fast.
// The table never changes the list: it sorts and filters a copy.
let allOrders: Order[] | undefined;
function getOrders() {
  return (allOrders ??= makeOrders(100_000));
}

/**
 * 100 000 orders, sorted, searched and paginated in the browser. Click a
 * header to sort, and type to search. `search` ignores case and accents,
 * and goes back to page 1. The columns are written inline, as they often are:
 * the table only sorts again when the items or the sort change. Here this
 * component renders again only when the search changes, and then the table
 * searches anyway. When the parent renders again for other reasons, like a
 * `page` it holds or a filter next to the table, inline columns make the
 * table read the search values of all rows again. With very many rows,
 * make the columns once then, outside or with `useMemo`.
 */
export function HundredThousandRows() {
  const orders = getOrders();
  const search = useInputState('');

  return (
    <Stack spacing="s">
      <SearchInput
        {...search}
        aria-label="Search orders"
        placeholder="Search customer, order or status"
        style={{ maxWidth: 360 }}
      />
      <TableContainer>
        <SmartTable
          caption="Orders"
          items={orders}
          search={search.value}
          limits={[10, 50, 100]}
          columns={[
            {
              id: 'id',
              header: 'Order',
              renderCell: (order) => `#${order.id}`,
            },
            {
              id: 'customer',
              header: 'Customer',
              renderCell: (order) => order.customer,
            },
            {
              id: 'status',
              header: 'Status',
              // Search the text people see, not the key.
              search: (order) => ORDER_STATUS[order.status].label,
              renderCell: (order) => (
                <Badge intent={ORDER_STATUS[order.status].intent}>
                  {ORDER_STATUS[order.status].label}
                </Badge>
              ),
            },
            {
              id: 'amount',
              header: 'Amount',
              renderCell: (order) => formatCurrency(order.amount),
              // The digits of the number are not the text people see.
              search: false,
              align: 'right',
            },
            {
              id: 'createdAt',
              header: 'Created',
              renderCell: (order) => formatDateTime(order.createdAt),
              align: 'right',
            },
          ]}
        />
      </TableContainer>
    </Stack>
  );
}

const recentOrders = makeOrders(24);

/**
 * Put a `LinkOverlay` in the cell that names the row, and a click or tap
 * anywhere on the row opens it. Here it is a button that opens the order
 * in a drawer. With `href` it is a link to a page. The checkboxes and the
 * Refund button keep working. Tab to a row to see the focus ring around it.
 */
export function ClickableRows() {
  const [open, setOpen] = useState(false);
  // Kept after close, so the drawer shows the order while it slides out.
  const [order, setOrder] = useState<Order | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [refunded, setRefunded] = useState<number[]>([]);
  const statusOf = (row: Order) =>
    refunded.includes(row.id) ? 'refunded' : row.status;

  return (
    <>
      <TableContainer>
        <SmartTable
          caption="Recent orders"
          items={recentOrders}
          selectedIds={selected}
          onSelectionChange={setSelected}
          limits={[10, 25]}
          columns={[
            {
              id: 'customer',
              header: 'Customer',
              renderCell: (row) => (
                <LinkOverlay
                  as="button"
                  onClick={() => {
                    setOrder(row);
                    setOpen(true);
                  }}
                >
                  {row.customer}
                </LinkOverlay>
              ),
            },
            {
              id: 'status',
              header: 'Status',
              renderCell: (row) => {
                const status = ORDER_STATUS[statusOf(row)];
                return <Badge intent={status.intent}>{status.label}</Badge>;
              },
              sort: statusOf,
            },
            {
              id: 'amount',
              header: 'Amount',
              renderCell: (row) => formatCurrency(row.amount),
              align: 'right',
            },
            {
              id: 'actions',
              header: <span className="dmk-visually-hidden">Actions</span>,
              renderCell: (row) => (
                <Button
                  size="s"
                  variant="outlined"
                  aria-label={`Refund ${row.customer}`}
                  disabled={statusOf(row) === 'refunded'}
                  onClick={() => setRefunded((ids) => [...ids, row.id])}
                >
                  Refund
                </Button>
              ),
              sort: false,
              align: 'right',
            },
          ]}
        />
      </TableContainer>
      <Modal
        title={order ? `Order ${order.id}` : undefined}
        aria-label={order ? undefined : 'Order'}
        placement={['bottom', 'right', 'right']}
        isOpen={open}
        onDismiss={() => setOpen(false)}
      >
        {order && (
          <DescriptionList>
            <DescriptionItem label="Customer">{order.customer}</DescriptionItem>
            <DescriptionItem label="Status">
              {ORDER_STATUS[statusOf(order)].label}
            </DescriptionItem>
            <DescriptionItem label="Amount">
              {formatCurrency(order.amount)}
            </DescriptionItem>
            <DescriptionItem label="Created">
              {formatDateTime(order.createdAt)}
            </DescriptionItem>
          </DescriptionList>
        )}
      </Modal>
    </>
  );
}
