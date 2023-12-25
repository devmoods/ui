import { useEffect, useMemo, useReducer, useRef } from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io/index.js';

import { PaginationControls } from './PaginationControls';
import {
  Table,
  TableContainer,
  createTableSorting,
  useStaticTableData,
  useTable,
} from './Table';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';

interface Product {
  id: number;
  name: string;
  description: string;
  quantity: number;
  price: number;
}

const products: Product[] = [];
for (let i = 0; i < 100; i++) {
  products.push({
    id: i,
    name: `Product With Long Desc ${i + 1}`,
    description: 'A very long description',
    quantity: Math.floor(Math.random() * 20),
    price: Math.floor(Math.random() * 3000),
  });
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
          offset={offset}
          total={data ? data.count : latestTotal.current}
        />
      </div>
    </TableContainer>
  );
}

const useMultiSorting = createTableSorting<Product>();

export function MultiSort() {
  const { sorted, getSortingColumnHeaderProps } = useMultiSorting();
  const items = useMemo(() => sorted(products), [sorted]);

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={items.slice(0, 5)}
        renderHeaderRow={() => (
          <tr>
            <th
              style={{ width: '60%' }}
              {...getSortingColumnHeaderProps('name', 'Name')}
            />
            <th
              style={{ width: '20%' }}
              data-align="right"
              {...getSortingColumnHeaderProps('quantity', 'Quantity')}
            />
            <th
              style={{ width: '20%' }}
              data-align="right"
              {...getSortingColumnHeaderProps('price', 'Price')}
            />
          </tr>
        )}
        renderRow={(row) => (
          <tr key={row.id}>
            <td>{row.name}</td>
            <td data-align="right">{row.quantity}</td>
            <td data-align="right">{row.price}</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

type RowSelectionAction =
  | { type: 'toggle'; id: string }
  | { type: 'toggleAll' };

function useRowSelection(availableIds: string[]) {
  const [selected, dispatch] = useReducer(
    (state: string[], action: RowSelectionAction) => {
      if (action.type === 'toggleAll') {
        if (state.length > 0) {
          return [];
        }
        return availableIds;
      } else if (action.type === 'toggle') {
        const set = new Set(state);
        if (set.has(action.id)) {
          set.delete(action.id);
        } else {
          set.add(action.id);
        }
        return Array.from(set);
      }
      return state;
    },
    [],
  );

  return {
    has(id: string | number) {
      return selected.includes(`${id}`);
    },
    toggleAll() {
      dispatch({ type: 'toggleAll' });
    },
    toggle(id: string | number) {
      dispatch({ type: 'toggle', id: `${id}` });
    },
    get length() {
      return selected.length;
    },
  };
}

export function RowSelection() {
  const { sorted, getSortingColumnHeaderProps } = useMultiSorting();
  const items = useMemo(() => sorted(products), [sorted]);
  const visibleItems = items.slice(0, 5);
  const selection = useRowSelection(visibleItems.map((x) => `${x.id}`));

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={visibleItems}
        renderHeaderRow={() => (
          <tr>
            <th>
              <Checkbox
                checked={selection.length > 0}
                onChange={selection.toggleAll}
                indeterminate={
                  selection.length > 0 &&
                  selection.length !== visibleItems.length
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
      />
      <div className="dmk-margin-top-m">
        <>{selection.length} rows selected</>
      </div>
    </TableContainer>
  );
}
