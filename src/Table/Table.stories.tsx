import * as React from 'react';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io';

import { Box } from '../Layout';
import { PaginationControls } from './PaginationControls';
import { Table, useStaticTableData, useTable } from './Table';

type Order = 'desc' | 'asc';

export default {
  title: 'Table',
  component: Table
};

type Product = {
  id: number;
  name: string;
  quantity: number;
};

const products: Product[] = [];
for (let i = 0; i < 1000; i++) {
  products.push({
    id: i,
    name: `Product ${i + 1}`,
    quantity: Math.floor(Math.random() * 20)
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
    <div>
      <Table
        caption="List of products"
        items={data.results}
        renderHeaderRow={() => (
          <tr>
            <th onClick={() => onSort('name')}>
              <span>Name {orderBy === 'name' && orderIcon}</span>
            </th>
            <th onClick={() => onSort('quantity')}>
              <span>Quantity {orderBy === 'quantity' && orderIcon}</span>
            </th>
          </tr>
        )}
        renderRow={row => (
          <tr>
            <td style={{ width: '50%' }}>{row.name}</td>
            <td style={{ width: '50%' }}>{row.quantity}</td>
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
    </div>
  );
}
