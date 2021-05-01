import * as React from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io';

import { Badge } from '../Badge';
import { Box } from '../Layout';
import { PaginationControls } from './PaginationControls';
import {
  Table,
  TableContainer,
  createTableSorting,
  useStaticTableData,
  useTable
} from './Table';

interface Product {
  id: number;
  name: string;
  quantity: number;
  price: number;
}

const products: Product[] = [];
for (let i = 0; i < 1000; i++) {
  products.push({
    id: i,
    name: `Product With Long Desc ${i + 1}`,
    quantity: Math.floor(Math.random() * 20),
    price: Math.floor(Math.random() * 3000)
  });
}

export function ProductTable() {
  const {
    limit,
    onLimitChange,
    page,
    onPageChange,
    offset,
    order,
    orderBy,
    onSort
  } = useTable<Product>({
    initialOrderBy: 'name'
  });

  const latestTotal = React.useRef(0);
  const data = useStaticTableData<Product>(products, {
    limit,
    offset,
    order,
    orderBy
  });

  React.useEffect(() => {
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
              style={{ width: 400 }}
              onClick={() => onSort('name')}
              data-sortable
              data-sticky
            >
              <span>Name {orderBy === 'name' && orderIcon}</span>
            </th>
            <th onClick={() => onSort('quantity')} data-sortable>
              <span>Quantity {orderBy === 'quantity' && orderIcon}</span>
            </th>
            <th onClick={() => onSort('price')} data-sortable>
              <span>Price {orderBy === 'price' && orderIcon}</span>
            </th>
          </tr>
        )}
        renderRow={row => (
          <tr key={row.id}>
            <td data-sticky>{row.name}</td>
            <td>{row.quantity}</td>
            <td>{row.price}</td>
          </tr>
        )}
      />

      <Box padding="m">
        <PaginationControls
          limit={limit}
          onLimitChange={onLimitChange}
          page={page}
          onPageChange={onPageChange}
          offset={offset}
          total={data ? data.count : latestTotal.current}
        />
      </Box>
    </TableContainer>
  );
}

const useSorting = createTableSorting<Product>();

export function MultiSort() {
  const { sorted, getSortingColumnHeaderProps } = useSorting(['-price']);
  const items = React.useMemo(() => sorted(products), [sorted]);

  return (
    <TableContainer>
      <Table
        caption="List of products"
        items={items}
        renderHeaderRow={() => (
          <tr>
            <th {...getSortingColumnHeaderProps('name')} />
            <th {...getSortingColumnHeaderProps('quantity')} />
            <th {...getSortingColumnHeaderProps('price')} />
          </tr>
        )}
        renderRow={row => (
          <tr key={row.id}>
            <td>{row.name}</td>
            <td>{row.quantity}</td>
            <td>{row.price}</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}
