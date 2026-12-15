import styles from './SearchInput.stories.module.scss';

import { useDeferredValue, useState } from 'react';
import { HiOutlineMagnifyingGlass, HiOutlinePlus } from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { SearchInput } from './SearchInput';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export function Playground() {
  const [query, setQuery] = useState('kaffe');
  const [label, setLabel] = useState(true);
  const [disabled, setDisabled] = useState(false);

  const code = jsx('SearchInput', [
    label ? 'label="Search products"' : 'aria-label="Search products"',
    'placeholder="Name or product number"',
    'value={query}',
    'onChange={(e) => setQuery(e.currentTarget.value)}',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        SearchInput is an Input with a search icon and a button that clears the
        text. Escape clears it too, except while an input method is composing
        text. Keep it controlled with <code>value</code>, so the clear button
        knows when to show.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={label}
              onChange={(e) => setLabel(e.currentTarget.checked)}
            >
              Visible label
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <div style={{ maxWidth: 360 }}>
          <SearchInput
            label={label ? 'Search products' : undefined}
            aria-label={label ? undefined : 'Search products'}
            placeholder="Name or product number"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            disabled={disabled}
          />
        </div>
      </PlaygroundLayout>
    </>
  );
}

const CUSTOMERS = [
  { id: 1, name: 'Kari Nordmann', city: 'Oslo', orders: 14, unpaid: 0 },
  { id: 2, name: 'Ola Hansen', city: 'Bergen', orders: 3, unpaid: 1250 },
  { id: 3, name: 'Ingrid Solberg', city: 'Trondheim', orders: 8, unpaid: 0 },
  { id: 4, name: 'Magnus Berg', city: 'Stavanger', orders: 21, unpaid: 0 },
  { id: 5, name: 'Sofie Lie', city: 'Tromsø', orders: 1, unpaid: 499 },
  { id: 6, name: 'Henrik Dahl', city: 'Kristiansand', orders: 6, unpaid: 0 },
];

function matches(text: string, query: string) {
  return text.toLocaleLowerCase('nb').includes(query.toLocaleLowerCase('nb'));
}

/**
 * Customers in an admin dashboard. The search filters the list as the user
 * types, on name and city. With no matches, an EmptyState offers to clear
 * the search.
 */
export function FilterList() {
  const [query, setQuery] = useState('');
  const search = useDeferredValue(query.trim());
  const customers = CUSTOMERS.filter(
    (customer) =>
      matches(customer.name, search) || matches(customer.city, search),
  );

  return (
    <Card className={styles.list} title="Customers">
      <Stack spacing="m" marginTop="s">
        <div className={styles.toolbar}>
          <SearchInput
            className={styles.search}
            aria-label="Search customers"
            placeholder="Name or city"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
          <Button size="m">
            <span className="dmk-text-with-icon">
              <HiOutlinePlus aria-hidden /> New customer
            </span>
          </Button>
        </div>
        <span className={styles.muted} aria-live="polite">
          {search
            ? `${customers.length} of ${CUSTOMERS.length} customers`
            : `${CUSTOMERS.length} customers`}
        </span>
        {customers.length > 0 ? (
          <ListGroup>
            {customers.map((customer) => (
              <ListGroupItem
                key={customer.id}
                start={<Avatar name={customer.name} aria-hidden />}
                title={customer.name}
                description={`${customer.city} · ${customer.orders} orders`}
              >
                {customer.unpaid > 0 && (
                  <span>
                    <Badge intent="warning">
                      Owes <Money value={customer.unpaid} fractionDigits={0} />
                    </Badge>
                  </span>
                )}
              </ListGroupItem>
            ))}
          </ListGroup>
        ) : (
          <EmptyState
            size="s"
            icon={<HiOutlineMagnifyingGlass />}
            title={`No customers match “${search}”`}
            description="Search for a first name, a last name or a city."
            actions={
              <Button variant="outlined" size="m" onClick={() => setQuery('')}>
                Clear search
              </Button>
            }
          />
        )}
      </Stack>
    </Card>
  );
}

const GROCERIES = [
  'Milk',
  'Brown cheese',
  'Bread',
  'Coffee',
  'Eggs',
  'Butter',
  'Apples',
  'Tacos',
];

function Highlight({ text, query }: { text: string; query: string }) {
  const index = text
    .toLocaleLowerCase('nb')
    .indexOf(query.toLocaleLowerCase('nb'));
  if (!query || index === -1) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, index)}
      <mark className={styles.match}>
        {text.slice(index, index + query.length)}
      </mark>
      {text.slice(index + query.length)}
    </>
  );
}

/**
 * A shopping list where the search also adds items. Matches are marked in
 * the list. If nothing matches, the user can add what they typed.
 */
export function ShoppingList() {
  const [items, setItems] = useState(GROCERIES);
  const [query, setQuery] = useState('');
  const search = query.trim();
  const found = items.filter((item) => matches(item, search));

  const add = () => {
    setItems((old) => [search, ...old]);
    setQuery('');
  };

  return (
    <Card className={styles.list} title="Shopping list">
      <Stack spacing="m" marginTop="s">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (search && found.length === 0) {
              add();
            }
          }}
        >
          <SearchInput
            label="Find or add an item"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </form>
        {found.length > 0 ? (
          <ListGroup>
            {found.map((item) => (
              <ListGroupItem
                key={item}
                title={<Highlight text={item} query={search} />}
              />
            ))}
          </ListGroup>
        ) : (
          <EmptyState
            size="s"
            title={`“${search}” is not on the list`}
            actions={
              <Button size="m" onClick={add}>
                <span className="dmk-text-with-icon">
                  <HiOutlinePlus aria-hidden /> Add “{search}”
                </span>
              </Button>
            }
          />
        )}
      </Stack>
    </Card>
  );
}
