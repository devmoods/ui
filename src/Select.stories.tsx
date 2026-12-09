import styles from './Select.stories.module.scss';

import { useState } from 'react';
import { HiOutlineShoppingBag } from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Select } from './Select';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const COUNTRIES = [
  ['NO', 'Norway'],
  ['SE', 'Sweden'],
  ['DK', 'Denmark'],
  ['FI', 'Finland'],
  ['IS', 'Iceland'],
] as const;

export function Playground() {
  const [placeholder, setPlaceholder] = useState(true);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [country, setCountry] = useState('');

  const code = jsx(
    'Select',
    [
      'label="Country"',
      placeholder && 'placeholder="Choose a country"',
      hint && 'hint="We ship to the Nordic countries"',
      error && 'error="Choose where to send the order"',
      disabled && 'disabled',
      'value={country}',
      'onChange={(e) => setCountry(e.currentTarget.value)}',
    ],
    '<option value="NO">Norway</option>\n<option value="SE">Sweden</option>\n…',
  );

  return (
    <>
      <Intro>
        Select lets the user pick one choice from a short list, like a country
        or a sort order. It is the native select, so it works well on phones.
        Use a <code>placeholder</code> when there is no good default.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={placeholder}
              onChange={(e) => setPlaceholder(e.currentTarget.checked)}
            >
              Placeholder
            </Switch>
            <Switch
              checked={hint}
              onChange={(e) => setHint(e.currentTarget.checked)}
            >
              Hint
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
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
        <div style={{ maxWidth: 320 }}>
          <Select
            label="Country"
            placeholder={placeholder ? 'Choose a country' : undefined}
            hint={hint ? 'We ship to the Nordic countries' : undefined}
            error={error ? 'Choose where to send the order' : undefined}
            disabled={disabled}
            value={placeholder ? country : country || 'NO'}
            onChange={(e) => setCountry(e.currentTarget.value)}
          >
            {COUNTRIES.map(([countryCode, name]) => (
              <option key={countryCode} value={countryCode}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * An address form. Select and Input have the same height, so they line up
 * when they sit next to each other.
 */
export function Address() {
  return (
    <Card className={styles.narrow} title="Where should we send it?">
      <Stack spacing="m" marginTop="s">
        <Input label="Name" autoComplete="name" defaultValue="Ola Hansen" />
        <Input
          label="Street address"
          autoComplete="street-address"
          defaultValue="Strandkaien 4"
        />
        <div className={styles.row}>
          <Input
            label="Postal code"
            autoComplete="postal-code"
            inputMode="numeric"
            defaultValue="5013"
          />
          <Select label="Country" autoComplete="country" defaultValue="NO">
            {COUNTRIES.map(([countryCode, name]) => (
              <option key={countryCode} value={countryCode}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      </Stack>
    </Card>
  );
}

const PRODUCTS = [
  { id: 1, name: 'Wool sweater, Setesdal', price: 1499, added: 3 },
  { id: 2, name: 'Rain jacket', price: 899, added: 1 },
  { id: 3, name: 'Hiking socks, 3 pairs', price: 249, added: 7 },
  { id: 4, name: 'Down vest', price: 1199, added: 2 },
  { id: 5, name: 'Knitted hat', price: 299, added: 5 },
];

type SortOrder = 'newest' | 'price-asc' | 'price-desc' | 'name';
type Product = (typeof PRODUCTS)[number];

const COMPARE: Record<SortOrder, (a: Product, b: Product) => number> = {
  newest: (a, b) => a.added - b.added,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name, 'nb'),
};

/** Sort order in the toolbar of a product list. The list sorts at once. */
export function SortProducts() {
  const [sort, setSort] = useState<SortOrder>('newest');

  const sorted = [...PRODUCTS].sort(COMPARE[sort]);

  return (
    <Stack spacing="m" style={{ maxWidth: 560 }}>
      <Stack horizontal alignItems="flex-end" justifyContent="space-between">
        <span className={styles.count}>{PRODUCTS.length} products</span>
        <div style={{ flex: '0 1 220px', minWidth: 0 }}>
          <Select
            label="Sort by"
            value={sort}
            onChange={(e) => setSort(e.currentTarget.value as SortOrder)}
          >
            <option value="newest">Newest first</option>
            <option value="price-asc">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
            <option value="name">Name, A to Å</option>
          </Select>
        </div>
      </Stack>
      <ListGroup>
        {sorted.map((product) => (
          <ListGroupItem
            key={product.id}
            title={product.name}
            end={<Money value={product.price} fractionDigits={0} />}
          />
        ))}
      </ListGroup>
    </Stack>
  );
}

const SIZES = [
  { size: 'XS', inStock: true },
  { size: 'S', inStock: true },
  { size: 'M', inStock: false },
  { size: 'L', inStock: true },
  { size: 'XL', inStock: true },
];

/**
 * A size picker on a product page. Sizes that are sold out are disabled
 * options. If the user adds to the cart without a size, the Select shows an
 * error.
 */
export function SizePicker() {
  const [size, setSize] = useState('');
  const [error, setError] = useState<string>();
  const [added, setAdded] = useState<string>();

  return (
    <Card
      className={styles.narrow}
      eyebrow={<Badge intent="success">New</Badge>}
      title="Wool sweater, Setesdal"
      description={<Money value={1499} fractionDigits={0} />}
    >
      <Stack spacing="m" marginTop="s">
        <Select
          label="Size"
          placeholder="Choose a size"
          value={size}
          error={error}
          onChange={(e) => {
            setSize(e.currentTarget.value);
            setError(undefined);
          }}
        >
          {SIZES.map((option) => (
            <option
              key={option.size}
              value={option.size}
              disabled={!option.inStock}
            >
              {option.inStock ? option.size : `${option.size} (sold out)`}
            </option>
          ))}
        </Select>
        <Button
          size="l"
          onClick={() => {
            if (!size) {
              setError('Choose a size first');
              return;
            }
            setAdded(size);
          }}
        >
          <span className="dmk-text-with-icon">
            <HiOutlineShoppingBag aria-hidden /> Add to cart
          </span>
        </Button>
      </Stack>
      <p className={styles.status} aria-live="polite">
        {added ? `Size ${added} is in your cart.` : ''}
      </p>
    </Card>
  );
}
