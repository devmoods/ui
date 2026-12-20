'use client';

import {
  Avatar,
  Card,
  createTableSorting,
  LinkOverlay,
  LocaleProvider,
  Picker,
  SmartTable,
  Table,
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

const statuses = [
  { value: 'new', label: 'New' },
  { value: 'done', label: 'Done' },
];

// A Picker with a value and a clear button, which it places itself.
function StatusPicker({ label, name }: { label: string; name: string }) {
  const [value, setValue] = useState<string | null>('new');
  return (
    <Picker
      aria-label={label}
      name={name}
      options={statuses}
      value={value}
      onChange={setValue}
      clearable
    />
  );
}

// A LinkOverlay in the name cell makes the whole row a link. The checkbox,
// the buttons and the Picker in the row keep working, and a plain Avatar
// does not take the click.
function RowLinks() {
  const [selected, setSelected] = useState<number[]>([]);
  const [clicked, setClicked] = useState<string[]>([]);
  const click = (what: string) => setClicked((list) => [...list, what]);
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
            id: 'avatar',
            header: 'Avatar',
            sort: false,
            renderCell: (person) => (
              <Avatar name={`${person.name} Berg`} data-testid="avatar" />
            ),
          },
          {
            id: 'actions',
            header: 'Actions',
            sort: false,
            renderCell: (person) => (
              <>
                <button type="button" onClick={() => click(person.name)}>
                  Remove {person.name}
                </button>
                <Avatar
                  as="button"
                  type="button"
                  name={`${person.name} Berg`}
                  aria-label={`Message ${person.name}`}
                  onClick={() => click(`message ${person.name}`)}
                />
              </>
            ),
          },
          {
            id: 'status',
            header: 'Status',
            sort: false,
            renderCell: (person) => (
              <StatusPicker
                label={`Status of ${person.name}`}
                name={`status-${person.id}`}
              />
            ),
          },
        ]}
      />
      <p>
        Clicked: <output id="row-links-clicked">{clicked.join(',')}</output>
      </p>
    </>
  );
}

// A row with no link of its own, but a Card with one. The Card holds its
// overlay, and the Picker next to it keeps its clear button in place.
function CardRow() {
  return (
    <SmartTable
      id="card-row"
      caption="Card row"
      items={[{ id: 1, name: 'Card' }]}
      columns={[
        {
          id: 'card',
          header: 'Card',
          renderCell: () => (
            <Card
              title={<LinkOverlay href="#card-1">Linked card</LinkOverlay>}
            />
          ),
        },
        {
          id: 'status',
          header: 'Status',
          sort: false,
          renderCell: () => (
            <StatusPicker label="Status of the card row" name="status-card" />
          ),
        },
      ]}
    />
  );
}

// Rows with only text and a link, without checkboxes or buttons that make
// them taller.
function TextRows() {
  return (
    <SmartTable
      id="text-rows"
      caption="Text rows"
      items={[
        { id: 1, name: 'Gro', city: 'Bodø' },
        { id: 2, name: 'Hans', city: 'Tromsø' },
      ]}
      columns={[
        {
          id: 'name',
          header: 'Name',
          renderCell: (person) => (
            <LinkOverlay href={`#text-${person.id}`}>{person.name}</LinkOverlay>
          ),
        },
        { id: 'city', header: 'City', renderCell: (person) => person.city },
      ]}
    />
  );
}

// A LinkOverlay in a Table with your own markup.
function OwnMarkup() {
  const rows = [
    { id: 1, name: 'Ida', city: 'Molde' },
    { id: 2, name: 'Jon', city: 'Skien' },
  ];
  return (
    <Table
      id="own-markup"
      caption="Own markup"
      items={rows}
      numColumns={2}
      renderHeaderRow={() => (
        <tr>
          <th>Name</th>
          <th>City</th>
        </tr>
      )}
      renderRow={(row) => (
        <tr key={row.id}>
          <td>
            <LinkOverlay href={`#own-${row.id}`}>{row.name}</LinkOverlay>
          </td>
          <td>{row.city}</td>
        </tr>
      )}
    />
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
      <CardRow />
      <TextRows />
      <OwnMarkup />
    </main>
  );
}
