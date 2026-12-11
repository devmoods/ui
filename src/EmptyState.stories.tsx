import { useState } from 'react';
import {
  HiOutlineInbox,
  HiOutlineMagnifyingGlass,
  HiOutlineShoppingBag,
} from 'react-icons/hi2';

import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { SearchInput } from './SearchInput';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground() {
  const [size, setSize] = useState<'s' | 'm'>('m');
  const [icon, setIcon] = useState(true);
  const [actions, setActions] = useState(true);

  const code = jsx('EmptyState', [
    icon && 'icon={<HiOutlineInbox />}',
    'title="No orders yet"',
    'description="Orders show up here when customers buy something."',
    actions && 'actions={<Button>Share your shop</Button>}',
    size !== 'm' && 'size="s"',
  ]);

  return (
    <>
      <Intro>
        Show an EmptyState when a list, a search or a page has nothing in it.
        Say why it is empty, and give the user a way to move on.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['s', 'Small'],
                  ['m', 'Medium'],
                ]}
              />
            </Control>
            <Switch
              checked={icon}
              onChange={(e) => setIcon(e.currentTarget.checked)}
            >
              Icon
            </Switch>
            <Switch
              checked={actions}
              onChange={(e) => setActions(e.currentTarget.checked)}
            >
              Actions
            </Switch>
          </>
        }
      >
        <EmptyState
          icon={icon ? <HiOutlineInbox /> : undefined}
          title="No orders yet"
          description="Orders show up here when customers buy something."
          actions={actions ? <Button>Share your shop</Button> : undefined}
          size={size}
        />
      </PlaygroundLayout>
    </>
  );
}

const PRODUCTS = [
  { name: 'Oak dining table', price: '4 900 kr' },
  { name: 'Oak chair', price: '2 490 kr' },
  { name: 'Wool blanket, grey', price: '899 kr' },
  { name: 'Reading lamp', price: '1 190 kr' },
];

/** A search with no results. Offer to clear the search. */
export function NoResults() {
  const [query, setQuery] = useState('blue sofa');
  const items = PRODUCTS.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 480 }}>
      <SearchInput
        label="Search"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      {items.length > 0 ? (
        <ListGroup>
          {items.map((item) => (
            <ListGroupItem key={item.name} title={item.name} end={item.price} />
          ))}
        </ListGroup>
      ) : (
        <EmptyState
          size="s"
          icon={<HiOutlineMagnifyingGlass />}
          title={`Nothing matches “${query}”`}
          description="Check the spelling, or try fewer words."
          actions={
            <Button variant="outlined" onClick={() => setQuery('')}>
              Clear search
            </Button>
          }
        />
      )}
    </Stack>
  );
}

/** Inside a Panel, as the first thing a new user sees. */
export function FirstUse() {
  return (
    <Panel style={{ maxWidth: 560 }}>
      <EmptyState
        icon={<HiOutlineShoppingBag />}
        title="Add your first product"
        description="Take a photo, set a price and you are ready to sell."
        actions={
          <>
            <Button>Add product</Button>
            <Button variant="outlined">Import from file</Button>
          </>
        }
      />
    </Panel>
  );
}

/**
 * Inside a Card. The card title is an `h3`, so the empty state title is an
 * `h4` with `titleAs`, and the heading order stays right.
 */
export function InsideACard() {
  return (
    <Card title="Recent orders" style={{ maxWidth: 400 }}>
      <EmptyState
        size="s"
        titleAs="h4"
        icon={<HiOutlineInbox />}
        title="No orders yet"
        description="Orders show up here when customers buy something."
      />
    </Card>
  );
}

/**
 * A shared link that no longer works. The file name and the link have no
 * spaces, and wrap inside the empty state on a phone.
 */
export function LinkNotFound() {
  return (
    <EmptyState
      size="s"
      title="No file called quarterly_report_2026_final_v3_approved.xlsx"
      description="Nothing at https://files.fjellstua.no/shared/7f3c9a1e2b4d4f6a8c0e1d2f3a4b. Ask the owner for a new link."
    />
  );
}
