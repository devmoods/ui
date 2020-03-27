import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo
} from 'react';
import { PaginationControls } from './PaginationControls';
import { Table, useTable, useStaticTableData } from './Table';
import { Stack } from '../Layout';
import { IoIosArrowDown, IoIosArrowUp } from 'react-icons/io';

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
  } = useTable<Product>('name');

  const latestTotal = useRef(0);
  const data = useStaticTableData<Product>(products, {
    limit,
    offset,
    order,
    orderBy
  });

  useEffect(() => {
    if (data) {
      latestTotal.current = data.count;
    }
  }, [data]);

  const orderIcon = order === 'asc' ? <IoIosArrowDown /> : <IoIosArrowUp />;

  return (
    <div>
      <Table
        items={data.results}
        renderHeaderRow={() => (
          <tr>
            <th onClick={() => onSort('name')}>
              Name {orderBy === 'name' && orderIcon}
            </th>
            <th onClick={() => onSort('quantity')}>
              Quantity {orderBy === 'quantity' && orderIcon}
            </th>
          </tr>
        )}
        renderRow={row => (
          <tr>
            <td>{row.name}</td>
            <td>{row.quantity}</td>
          </tr>
        )}
      />

      <Stack padding={16}>
        <PaginationControls
          limit={limit}
          onLimitChange={onLimitChange}
          page={page}
          onPageChange={onPageChange}
          offset={offset}
          total={data ? data.count : latestTotal.current}
        />
      </Stack>
    </div>
  );
}
