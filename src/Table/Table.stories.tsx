import { intlFormat } from 'date-fns';
import { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io';

import { PaginationControls } from './PaginationControls';
import { createTableSorting, type TableOrder } from './sorting';
import { Table, TableContainer, useTable } from './Table';
import { TableFilterPanel } from './TableFilterPanel';
import { useTableRowSelection } from './useTableRowSelection';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { useInputState } from '../Input';
import { Stack } from '../Layout';
import { SearchInput } from '../SearchInput';
import { Switch } from '../Switch';
import { Tooltip } from '../Tooltip';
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

function useStaticTableData<T>(
  items: T[],
  {
    limit,
    offset,
    orderBy,
    order,
  }: {
    limit: number;
    offset: number;
    orderBy: keyof T;
    order: TableOrder;
  },
): { count: number; results: T[] } {
  return useMemo(() => {
    const results = items.slice().sort((a, b) => {
      if (a[orderBy] < b[orderBy]) {
        return order === 'asc' ? -1 : 1;
      }

      if (a[orderBy] > b[orderBy]) {
        return order === 'asc' ? 1 : -1;
      }

      return 0;
    });

    return {
      count: results.length,
      results: results.slice(offset, offset + limit),
    };
  }, [items, limit, offset, orderBy, order]);
}

export function WithPaginationControls() {
  const {
    limit,
    onLimitChange,
    page,
    onPageChange,
    offset,
    order,
    orderBy,
    onSort,
  } = useTable<Product>({
    initialOrderBy: 'name',
    initialLimit: 5,
  });

  const latestTotal = useRef(0);
  const data = useStaticTableData<Product>(products, {
    limit,
    offset,
    order,
    orderBy,
  });

  useEffect(() => {
    if (data) {
      latestTotal.current = data.count;
    }
  }, [data]);

  const orderIcon = order === 'asc' ? <IoIosArrowDown /> : <IoIosArrowUp />;

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={data.results}
        columnWidthFixedAfterFirstRender={false}
        renderHeaderRow={() => (
          <tr>
            <th
              style={{ minWidth: 200 }}
              onClick={() => onSort('name')}
              data-sortable
              data-sticky
            >
              Name {orderBy === 'name' && orderIcon}
            </th>
            <th onClick={() => onSort('quantity')} data-sortable>
              Quantity {orderBy === 'quantity' && orderIcon}
            </th>
            <th onClick={() => onSort('price')} data-sortable>
              Price {orderBy === 'price' && orderIcon}
            </th>
            <th data-align="right">Actions</th>
          </tr>
        )}
        renderRow={(row) => (
          <tr key={row.id}>
            <td data-sticky>{row.name}</td>
            <td>{row.quantity}</td>
            <td>{row.price}</td>
            <td data-align="right">
              <Button size="s" intent="danger">
                Delete
              </Button>
            </td>
          </tr>
        )}
      />

      <div className="dmk-margin-top-m">
        <PaginationControls
          limit={limit}
          onLimitChange={onLimitChange}
          page={page}
          onPageChange={onPageChange}
          // eslint-disable-next-line react-hooks/refs
          total={data ? data.count : latestTotal.current}
        />
      </div>
    </TableContainer>
  );
}

const useMultiSorting = createTableSorting<
  Product,
  { nameLengths: Record<string, number> }
>({
  keys: {
    name: (x) => x.name,
    quantity: (x, ctx) => ctx.nameLengths[x.id],
  },
});

const fuzzySearch = <T,>(items: T[], value: string) => {
  return items.filter((item) => JSON.stringify(item).includes(value));
};

export function MultiSort() {
  const nameLengths = Object.fromEntries(
    products.map((p) => [p.id, p.name.length]),
  );

  const { sorted, getThProps } = useMultiSorting([], {
    nameLengths,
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
        <SearchInput {...search} />
        <TableFilterPanel filterCount={filterCount}>
          <Switch
            checked={expensive}
            onChange={(e) => setExpensive(e.currentTarget.checked)}
          >
            Expensive only
          </Switch>
        </TableFilterPanel>
      </Stack>
      <TableContainer>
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
                {...getThProps(
                  'publishedAt',
                  <Tooltip title="The date it was published">
                    Published
                  </Tooltip>,
                )}
              />
            </tr>
          )}
          renderRow={(row) => (
            <tr key={row.id}>
              <td>{row.name}</td>
              <td data-align="right">{row.quantity}</td>
              <td data-align="right">{row.price}</td>
              <td data-align="right">{intlFormat(row.publishedAt)}</td>
            </tr>
          )}
        />
      </TableContainer>
    </>
  );
}

export function RowSelection() {
  const { sorted, getSortingColumnHeaderProps } = useMultiSorting([], {
    nameLengths: {},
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
                checked={selection.length() > 0}
                onChange={selection.toggleAll}
                indeterminate={
                  selection.length() > 0 &&
                  selection.length() !== visibleItems.length
                }
              />
            </th>
            <th {...getSortingColumnHeaderProps('name', 'Name')} />
            <th {...getSortingColumnHeaderProps('quantity', 'Quantity')} />
            <th {...getSortingColumnHeaderProps('price', 'Price')} />
          </tr>
        )}
        renderRow={(row) => (
          <tr key={row.id}>
            <td>
              <Checkbox
                value={row.id}
                checked={selection.has(row.id)}
                onChange={(e) => selection.toggle(e.currentTarget.value)}
              />
            </td>
            <td>{row.name}</td>
            <td>{row.quantity}</td>
            <td>{row.price}</td>
          </tr>
        )}
        footer={
          <tr>
            <td colSpan={4}>{selection.length()} rows selected</td>
          </tr>
        }
      />
    </TableContainer>
  );
}
