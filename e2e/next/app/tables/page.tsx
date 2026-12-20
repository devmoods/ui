'use client';

import {
  createTableSorting,
  LinkOverlay,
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

// A table inside a cell of a table with row selection. Selecting the outer
// row must not tint the rows of the inner table.
function NestedSelection() {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <SmartTable
      id="nested"
      caption="Nested"
      items={people}
      selectedIds={selected}
      onSelectionChange={setSelected}
      columns={[
        ...columns,
        {
          id: 'inner',
          header: 'Inner',
          renderCell: (person: Person) => (
            <SmartTable
              id={`inner-${person.id}`}
              caption="Inner"
              items={[{ id: 1, city: 'Oslo' }]}
            />
          ),
        },
      ]}
    />
  );
}

// Row selection with enough rows for a Shift click range.
function Selection() {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <SmartTable
      id="selection"
      caption="Selection"
      items={[
        { id: 1, name: 'Anna' },
        { id: 2, name: 'Bo' },
        { id: 3, name: 'Cato' },
        { id: 4, name: 'Dina' },
      ]}
      columns={[
        {
          id: 'name',
          header: 'Name',
          renderCell: (person: { name: string }) => person.name,
        },
      ]}
      selectedIds={selected}
      onSelectionChange={setSelected}
    />
  );
}

// A LinkOverlay in the name cell makes the whole row a link. The checkbox
// and the button in the row keep working.
function RowLinks() {
  const [selected, setSelected] = useState<number[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  return (
    <>
      <SmartTable
        id="row-links"
        caption="Row links"
        items={[
          { id: 1, name: 'Eva', city: 'Oslo' },
          { id: 2, name: 'Finn', city: 'Bergen' },
        ]}
        selectedIds={selected}
        onSelectionChange={setSelected}
        columns={[
          {
            id: 'name',
            header: 'Name',
            renderCell: (person) => (
              <LinkOverlay href={`#person-${person.id}`}>
                {person.name}
              </LinkOverlay>
            ),
          },
          { id: 'city', header: 'City', renderCell: (person) => person.city },
          {
            id: 'actions',
            header: 'Actions',
            sort: false,
            renderCell: (person) => (
              <button
                type="button"
                onClick={() => setRemoved((names) => [...names, person.name])}
              >
                Remove {person.name}
              </button>
            ),
          },
        ]}
      />
      <p>
        Removed: <output id="row-links-removed">{removed.join(',')}</output>
      </p>
    </>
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
      <NestedSelection />
      <Selection />
      <RowLinks />
    </main>
  );
}
