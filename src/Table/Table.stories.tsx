import { useDeferredValue, useMemo, useState } from 'react';

import { PaginationControls } from './PaginationControls';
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
} from './Table';
import { TableFilterPanel } from './TableFilterPanel';
import { useTableRowSelection } from './useTableRowSelection';

import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { formatCurrency, formatDateTime } from '../format';
import { useInputState } from '../Input';
import { Stack } from '../Layout';
import { SearchInput } from '../SearchInput';
import { Switch } from '../Switch';
import { useQuery } from '../useQuery';
import { useToggle } from '../useToggle';

interface Product {
  id: number;
  name: string;
  description: string;
  quantity: number;
  price: number;
  publishedAt: Date;
}

const products: Product[] = [];
for (let i = 0; i < 100; i++) {
  products.push({
    id: i,
    name: `${i % 2 === 0 ? 'p' : 'P'}roduct With Long Desc ${i + 1}`,
    description: 'A very long description',
    quantity: Math.floor(Math.random() * 20),
    price: Math.floor(Math.random() * 3000),
    publishedAt: new Date(
      2023,
      (Math.random() * 12) | 0,
      (Math.random() * 28) | 0,
    ),
  });
}

function paginated<T>(items: T[], limit: number, page: number) {
  return {
    results: items.slice((page - 1) * limit, page * limit),
    count: items.length,
  };
}

export function WithPaginationControls() {
  const [limit, onLimitChange] = useState(10);
  const [page, onPageChange] = useState(1);
  const { sorted, getThProps } = useSorting(tableSorting, {
    context: { nameLengths: {} },
  });
  const data = paginated(sorted(products), limit, page);

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={data.results}
        renderHeaderRow={() => (
          <tr>
            <th
              style={{ minWidth: 200 }}
              data-sticky
              {...getThProps('name', 'Name')}
            />
            <th data-align="right" {...getThProps('quantity', 'Quantity')} />
            <th data-align="right" {...getThProps('price', 'Price')} />
            <th data-align="right">Actions</th>
          </tr>
        )}
        renderRow={(row) => (
          <tr key={row.id}>
            <td data-sticky>{row.name}</td>
            <td data-align="right">{row.quantity}</td>
            <td data-align="right">{formatCurrency(row.price)}</td>
            <td data-align="right">
              <Button size="s" intent="danger">
                Delete
              </Button>
            </td>
          </tr>
        )}
        renderFooter={({ numColumns }) => (
          <tr style={{ height: 64 }}>
            <td colSpan={numColumns}>
              <PaginationControls
                limit={limit}
                onLimitChange={onLimitChange}
                page={page}
                onPageChange={onPageChange}
                total={data.count}
              />
            </td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

const tableSorting = createTableSorting<Product>({
  keys: {
    name: (x) => x.name,
    quantity: (x) => x.quantity,
  },
});

const fuzzySearch = <T,>(items: T[], value: string) => {
  return items.filter((item) => JSON.stringify(item).includes(value));
};

export function MultiSort() {
  const nameLengths = Object.fromEntries(
    products.map((p) => [p.id, p.name.length]),
  );

  const { sorted, getThProps } = useSorting(tableSorting, {
    initialSortingColumns: [],
    context: { nameLengths },
  });

  const search = useInputState('');
  const searchValue = useDeferredValue(search.value);

  const [expensive, setExpensive] = useToggle(false);

  const items = useMemo(
    () =>
      fuzzySearch(
        sorted(products.filter((x) => (expensive ? x.price > 1000 : true))),
        searchValue,
      ),
    [sorted, expensive, searchValue],
  );

  const filterCount = [expensive].filter((x) => !!x).length;

  return (
    <>
      <Stack horizontal>
        <SearchInput
          {...search}
          aria-label="Search products"
          placeholder="Search products"
        />
        <TableFilterPanel filterCount={filterCount}>
          <Switch
            checked={expensive}
            onChange={(e) => setExpensive(e.currentTarget.checked)}
          >
            Expensive only
          </Switch>
        </TableFilterPanel>
      </Stack>
      <TableContainer className="dmk-margin-top-s">
        <Table
          caption="List of products"
          items={items.slice(0, 15)}
          renderEmpty={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns}>No items</td>
            </tr>
          )}
          renderHeaderRow={() => (
            <tr>
              <th style={{ width: '40%' }} {...getThProps('name', 'Name')} />
              <th
                style={{ width: '20%' }}
                data-align="right"
                {...getThProps('quantity', 'Quantity')}
              />
              <th
                style={{ width: '20%' }}
                data-align="right"
                {...getThProps('price', 'Price')}
              />
              <th
                style={{ width: '20%' }}
                data-align="right"
                {...getThProps('publishedAt', 'Published')}
              />
            </tr>
          )}
          renderRow={(row) => (
            <tr key={row.id}>
              <td>{row.name}</td>
              <td data-align="right">{row.quantity}</td>
              <td data-align="right">{formatCurrency(row.price)}</td>
              <td data-align="right">{formatDateTime(row.publishedAt)}</td>
            </tr>
          )}
        />
      </TableContainer>
    </>
  );
}

export function RowSelection() {
  const { sorted, getThProps } = useSorting(tableSorting, {
    context: { nameLengths: {} },
  });

  const items = useMemo(() => sorted(products), [sorted]);
  const visibleItems = items.slice(0, 5);
  const selection = useTableRowSelection(visibleItems.map((x) => `${x.id}`));

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={visibleItems}
        renderHeaderRow={() => (
          <tr>
            <th>
              <Checkbox
                aria-label="Select all rows"
                checked={selection.length > 0}
                onChange={selection.toggleAll}
                indeterminate={selection.indeterminate}
              />
            </th>
            <th {...getThProps('name', 'Name')} />
            <th data-align="right" {...getThProps('quantity', 'Quantity')} />
            <th data-align="right" {...getThProps('price', 'Price')} />
          </tr>
        )}
        renderRow={(row) => (
          <tr key={row.id}>
            <td>
              <Checkbox
                aria-label={`Select ${row.name}`}
                value={row.id}
                checked={selection.has(row.id)}
                onChange={(e) => selection.toggle(e.currentTarget.value)}
              />
            </td>
            <td>{row.name}</td>
            <td data-align="right">{row.quantity}</td>
            <td data-align="right">{formatCurrency(row.price)}</td>
          </tr>
        )}
        renderFooter={({ numColumns }) => (
          <tr>
            <td colSpan={numColumns}>{selection.length} rows selected</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

const definition: SmartTableDefinition<Product>[] = [
  {
    id: 'name',
    header: 'Name',
    renderCell: (row) => row.name,
    sort: (row) => row.name,
    width: 50,
  },
  {
    id: 'quantity',
    header: 'Quantity',
    renderCell: (row) => row.quantity,
    sort: (row) => row.quantity,
    width: 15,
    align: 'right',
  },
  {
    id: 'publishedAt',
    header: 'Published at',
    renderCell: (row) => formatDateTime(row.publishedAt),
    sort: (row) => row.publishedAt,
    width: 25,
    align: 'right',
  },
  {
    id: 'actions',
    header: 'Actions',
    renderCell: () => (
      <Button size="s" variant="outlined">
        Edit
      </Button>
    ),
    sort: false,
    width: 10,
    align: 'right',
  },
];

/**
 * SmartTable sorts and paginates the items in the browser. `align` lines
 * up numbers on the right, and `sort: false` turns sorting off for a
 * column.
 */
export const DataTable = () => {
  return (
    <TableContainer>
      <SmartTable
        caption="List of products"
        columns={definition}
        items={products}
        defaultSortColumns={['-publishedAt']}
      />
    </TableContainer>
  );
};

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
        caption="List of products"
        columns={definition}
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
  status: string;
  amount: number;
  createdAt: Date;
}

const CUSTOMERS = ['Ørsted', 'Aker', 'Equinor', 'Kiwi', 'Åsen', 'Bergen'];
const STATUSES = ['Open', 'Paid', 'Late', 'Void'];

function makeOrders(count: number): Order[] {
  // A fixed seed, so the rows are the same each time.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    customer: `${CUSTOMERS[i % CUSTOMERS.length]} ${Math.floor(random() * 5000)}`,
    status: STATUSES[Math.floor(random() * STATUSES.length)],
    amount: Math.round(random() * 1_000_000) / 100,
    createdAt: new Date(Date.UTC(2024, 0, 1) + Math.floor(random() * 6e10)),
  }));
}

/**
 * 100 000 rows, sorted and paginated in the browser. Click a header to
 * sort, and type to search. The columns are written inline, as they often
 * are: the table only sorts again when the items or the sort change.
 */
export function HundredThousandRows() {
  const [orders] = useState(() => makeOrders(100_000));
  const search = useInputState('');
  const query = search.value.trim().toLowerCase();
  const items = useMemo(
    () =>
      query
        ? orders.filter((order) => order.customer.toLowerCase().includes(query))
        : orders,
    [orders, query],
  );

  return (
    <>
      <SearchInput
        {...search}
        aria-label="Search customers"
        placeholder="Search customers"
      />
      <TableContainer className="dmk-margin-top-s">
        <SmartTable
          caption="Orders"
          items={items}
          limits={[10, 50, 100]}
          columns={[
            {
              id: 'id',
              header: 'Order',
              renderCell: (order) => `#${order.id}`,
              align: 'right',
            },
            {
              id: 'customer',
              header: 'Customer',
              renderCell: (order) => order.customer,
            },
            {
              id: 'status',
              header: 'Status',
              renderCell: (order) => order.status,
            },
            {
              id: 'amount',
              header: 'Amount',
              renderCell: (order) => formatCurrency(order.amount),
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
    </>
  );
}
