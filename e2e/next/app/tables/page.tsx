'use client';

import {
  createTableSorting,
  LocaleProvider,
  SmartTable,
  useSorting,
} from '@devmoods/ui';
import { useState } from 'react';

interface Person {
  id: number;
  name: string;
  age: number;
}

const people: Person[] = [
  { id: 1, name: 'Zoe', age: 30 },
  { id: 2, name: 'Åse', age: 40 },
];

const columns = [
  {
    id: 'name',
    header: 'Name',
    renderCell: (person: Person) => person.name,
  },
];

const sorting = createTableSorting<Person>();

// useSorting in a plain <table>, without the library's table class.
function PlainTable() {
  const { getThProps, sortColumns } = useSorting(sorting);
  const [outsideClicks, setOutsideClicks] = useState(0);
  return (
    <div style={{ padding: 40 }}>
      <table>
        <thead>
          <tr>
            <th id="plain-name" {...getThProps('name', 'Name')} />
            <th id="plain-age" {...getThProps('age', 'Age')} />
          </tr>
        </thead>
      </table>
      <p>
        Sorted by: <output id="plain-sort">{sortColumns.join(',')}</output>
      </p>
      <button
        id="outside"
        style={{ marginTop: 40 }}
        onClick={() => setOutsideClicks((count) => count + 1)}
      >
        Outside ({outsideClicks})
      </button>
    </div>
  );
}

export default function TablesPage() {
  return (
    <main>
      {/* No language: sorts as English, the same on the server and in a
          Norwegian browser. */}
      <LocaleProvider locale={undefined}>
        <SmartTable
          id="no-locale"
          caption="No locale"
          items={people}
          columns={columns}
          defaultSortColumns={['name']}
        />
      </LocaleProvider>
      {/* The layout's nb-NO: Å comes after Z. */}
      <SmartTable
        id="nb"
        caption="Norwegian"
        items={people}
        columns={columns}
        defaultSortColumns={['name']}
      />
      <PlainTable />
      {/* A search from the start, like from the URL. The browser's own
          language must not change which rows match: in Turkish, `I` in
          lower case is `ı`, not `i`. */}
      <SmartTable
        id="search"
        caption="Search"
        items={[
          { id: 1, name: 'Ira' },
          { id: 2, name: 'Bo' },
          { id: 3, name: 'Liv' },
        ]}
        search="i"
      />
    </main>
  );
}
