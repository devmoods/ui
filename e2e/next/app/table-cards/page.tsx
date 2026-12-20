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

interface Member {
  id: number;
  name: string;
  city: string;
  notes: string;
}

const notes =
  'Prefers email over phone calls, and wants the invoice on paper as well. Lives near the harbour, so deliveries go to the back door after four.';

const members: Member[] = [
  { id: 1, name: 'Zoe', city: 'Oslo', notes },
  { id: 2, name: 'Åse', city: 'Bergen', notes },
  {
    id: 3,
    name: 'Maximiliana Alexandrina Konstantinopoulou-Wilhelmsen',
    city: 'Tromsø',
    notes,
  },
];

const sorting = createTableSorting<Member>();

// Table with its own markup: the app sets data-label, and the title is a
// row header. The Name header is sticky, which only counts in the table
// layout. Sortable, it must hold its sort button's overlay in cards, or a
// tap on a card sorts. The notes do not wrap in the table, so it scrolls
// sideways on a desktop.
function OwnMarkup({ id, sortable }: { id: string; sortable: boolean }) {
  const { getThProps, sorted } = useSorting(sorting);
  return (
    <TableContainer>
      <Table
        id={id}
        caption={id}
        layout={['cards', 'table', 'table']}
        items={sorted(members)}
        renderHeaderRow={() => (
          <tr>
            {sortable ? (
              <th data-sticky="true" {...getThProps('name', 'Name')} />
            ) : (
              <th data-sticky="true">Name</th>
            )}
            <th>City</th>
            {/* Focusable itself, so it must not be hidden. */}
            <th tabIndex={0}>Notes</th>
          </tr>
        )}
        renderRow={(member) => (
          <tr key={member.id}>
            <th scope="row" data-sticky="true">
              {member.name}
            </th>
            <td data-label="City">{member.city}</td>
            <td data-label="Notes">{member.notes}</td>
          </tr>
        )}
      />
    </TableContainer>
  );
}

// A long sortable header, and headers with a field or a button and no
// sort, with widths in percent.
function Headers() {
  const [picked, setPicked] = useState(0);
  return (
    <TableContainer>
      <SmartTable
        id="headers"
        caption="Headers"
        layout={['cards', 'table', 'table']}
        items={people}
        columns={[
          { id: 'name', header: 'Name', renderCell: (person) => person.name },
          {
            id: 'city',
            header: <input aria-label="Filter city" />,
            sort: false,
            width: 30,
            renderCell: (person) => person.city,
          },
          {
            id: 'age',
            header:
              'Amount credited to the customer during the previous calendar month',
            renderCell: (person) => person.age,
          },
          {
            id: 'pick',
            header: (
              <Button size="s" onClick={() => setPicked((count) => count + 1)}>
                Pick all ({picked})
              </Button>
            ),
            sort: false,
            width: 10,
            renderCell: () => 'yes',
          },
        ]}
      />
    </TableContainer>
  );
}

// Cards where a link in the title opens the whole card.
function Links({ id, hidden }: { id: string; hidden?: string[] }) {
  return (
    <SmartTable
      id={id}
      caption={id}
      layout="cards"
      items={people}
      hiddenColumns={hidden}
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
      <OwnMarkup id="own-sortable" sortable />
      <OwnMarkup id="own-plain" sortable={false} />
      <Headers />
      <TableContainer>
        <SmartTable
          id="empty"
          caption="Empty"
          layout="cards"
          items={[] as Person[]}
          columns={[
            { id: 'name', header: 'Name', renderCell: (person) => person.name },
          ]}
          renderEmpty={({ numColumns }) => (
            <tr>
              <td colSpan={numColumns}>
                Sorry, no orders match this filter. Try changing the search
                terms or clearing filters.
              </td>
            </tr>
          )}
        />
      </TableContainer>
      <Links id="links" />
      {/* Only the title left, like after hiding the other columns. */}
      <Links id="links-one" hidden={['city', 'age']} />
    </main>
  );
}
