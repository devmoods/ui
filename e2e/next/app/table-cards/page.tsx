'use client';

import {
  Button,
  createTableSorting,
  LinkOverlay,
  SmartTable,
  Table,
  TableContainer,
  useSorting,
} from '@devmoods/ui';
import { useState } from 'react';

interface Person {
  id: number;
  name: string;
  city: string;
  age: number;
}

const people: Person[] = [
  { id: 1, name: 'Zoe', city: 'Oslo', age: 30 },
  { id: 2, name: 'Åse', city: 'Bergen', age: 40 },
  { id: 3, name: 'Bo', city: 'Tromsø', age: 25 },
];

// Cards on phones, a table on tablets and up. With row selection, a column
// without a sort and one without a text header, and widths in percent.
function Responsive() {
  const [selected, setSelected] = useState<number[]>([]);
  return (
    <TableContainer>
      <SmartTable
        id="responsive"
        caption="People"
        layout={['cards', 'table', 'table']}
        items={people}
        selectedIds={selected}
        onSelectionChange={setSelected}
        columns={[
          {
            id: 'name',
            header: 'Name',
            width: 40,
            renderCell: (person) => person.name,
          },
          {
            id: 'city',
            header: 'City',
            sort: false,
            width: 30,
            renderCell: (person) => person.city,
          },
          {
            id: 'age',
            header: 'Age',
            align: 'right',
            width: 20,
            renderCell: (person) => person.age,
          },
          {
            id: 'actions',
            header: <span className="dmk-visually-hidden">Actions</span>,
            sort: false,
            width: 10,
            renderCell: (person) => (
              <Button size="s" variant="outlined">
                Edit {person.name}
              </Button>
            ),
          },
        ]}
      />
    </TableContainer>
  );
}

const sorting = createTableSorting<Person>();

// Table with its own markup: the app sets data-label. Both headers are
// sticky, which only counts in the table layout. The sortable one must
// hold its sort button's overlay in cards too, or a tap on a card sorts.
function OwnMarkup() {
  const { getThProps, sorted } = useSorting(sorting);
  return (
    <TableContainer>
      <Table
        id="own-markup"
        caption="Own markup"
        layout="cards"
        items={sorted(people)}
        renderHeaderRow={() => (
          <tr>
            <th data-sticky="true" {...getThProps('name', 'Name')} />
            <th data-sticky="true">City</th>
          </tr>
        )}
        renderRow={(person) => (
          <tr key={person.id}>
            <td data-sticky="true">{person.name}</td>
            <td data-label="City">{person.city}</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

// Cards where a link in the title opens the whole card.
function Links() {
  return (
    <SmartTable
      id="links"
      caption="Links"
      layout="cards"
      items={people}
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
        { id: 'age', header: 'Age', renderCell: (person) => person.age },
      ]}
    />
  );
}

export default function TableCardsPage() {
  return (
    <main>
      <Responsive />
      <OwnMarkup />
      <Links />
    </main>
  );
}
