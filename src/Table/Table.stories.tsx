import * as React from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io';

import { Box } from '../Layout';
import { PaginationControls } from './PaginationControls';
import { Table, TableContainer, useStaticTableData, useTable } from './Table';

type Order = 'desc' | 'asc';

export default {
  title: 'Table',
  component: Table
};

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

export function ExampleTable() {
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
          <tr>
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
