import styles from './Picker.stories.module.scss';

import { type SubmitEvent, useMemo, useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Input } from './Input';
import { Stack } from './Layout';
import { Picker, type PickerOption } from './Picker';
import { Select } from './Select';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const FRUITS: PickerOption[] = [
  { value: 'apple', label: 'Apple', icon: '🍎' },
  { value: 'banana', label: 'Banana', icon: '🍌' },
  { value: 'cherry', label: 'Cherry', icon: '🍒' },
  { value: 'grapes', label: 'Grapes', icon: '🍇' },
  { value: 'kiwi', label: 'Kiwi', icon: '🥝', disabled: true },
  { value: 'lemon', label: 'Lemon', icon: '🍋' },
  { value: 'mango', label: 'Mango', icon: '🥭' },
  { value: 'melon', label: 'Melon', icon: '🍈' },
  { value: 'peach', label: 'Peach', icon: '🍑' },
  { value: 'pear', label: 'Pear', icon: '🍐' },
  { value: 'pineapple', label: 'Pineapple', icon: '🍍' },
  { value: 'strawberry', label: 'Strawberry', icon: '🍓' },
];

export function Playground() {
  const [multiple, setMultiple] = useState(false);
  const [searchable, setSearchable] = useState(true);
  const [clearable, setClearable] = useState(true);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [fruit, setFruit] = useState<string | null>(null);
  const [fruits, setFruits] = useState<string[]>([]);

  const code = jsx('Picker', [
    'label="Fruit"',
    'options={fruits}',
    multiple && 'multiple',
    !searchable && 'searchable={false}',
    clearable && 'clearable',
    hint && 'hint="Pick your favorite"',
    error && 'error="Choose a fruit"',
    disabled && 'disabled',
    'value={value}',
    'onChange={setValue}',
  ]);

  return (
    <>
      <Intro>
        Picker lets the user choose from a list, like a native select, but with
        search, icons, descriptions, groups and more than one choice. It has the
        keys of a native select: arrows, Home, End and typing the first letters.
        Space opens the list after a pause in typing. With a <code>name</code>{' '}
        it is sent with a form. On phones the options open in a sheet from the
        bottom. Use <code>Select</code> for short and plain lists.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={multiple}
              onChange={(e) => setMultiple(e.currentTarget.checked)}
            >
              Multiple
            </Switch>
            <Switch
              checked={searchable}
              onChange={(e) => setSearchable(e.currentTarget.checked)}
            >
              Searchable
            </Switch>
            <Switch
              checked={clearable}
              onChange={(e) => setClearable(e.currentTarget.checked)}
            >
              Clearable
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
          {multiple ? (
            <Picker
              label="Fruit"
              options={FRUITS}
              multiple
              searchable={searchable}
              clearable={clearable}
              hint={hint ? 'Pick your favorite' : undefined}
              error={error ? 'Choose a fruit' : undefined}
              disabled={disabled}
              value={fruits}
              onChange={setFruits}
            />
          ) : (
            <Picker
              label="Fruit"
              options={FRUITS}
              searchable={searchable}
              clearable={clearable}
              hint={hint ? 'Pick your favorite' : undefined}
              error={error ? 'Choose a fruit' : undefined}
              disabled={disabled}
              value={fruit}
              onChange={setFruit}
            />
          )}
        </div>
      </PlaygroundLayout>
    </>
  );
}

// Every country the browser knows, with its flag.
function getCountries(): PickerOption[] {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const notCountries = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ']);
  const countries: PickerOption[] = [];

  for (const first of letters) {
    for (const second of letters) {
      const code = first + second;
      const name = names.of(code);
      if (!name || name === code || notCountries.has(code)) {
        continue;
      }
      if (name.startsWith('Unknown') || name.includes('Pseudo')) {
        continue;
      }
      const flag = String.fromCodePoint(
        ...code.split('').map((char) => 0x1f1e6 + char.charCodeAt(0) - 65),
      );
      countries.push({ value: code, label: name, icon: flag });
    }
  }
  return countries.sort((a, b) => a.label.localeCompare(b.label, 'en'));
}

/**
 * About 250 countries with flags. The search field shows by itself when
 * there are more than 10 options. Type to narrow the list, or type the first
 * letters on the closed field to jump to a country, like in a native select.
 */
export function Countries() {
  const countries = useMemo(getCountries, []);
  const [country, setCountry] = useState<string | null>('NO');

  return (
    <Card className={styles.narrow} title="Where do you live?">
      <Stack spacing="m" marginTop="s">
        <Picker
          label="Country"
          options={countries}
          value={country}
          onChange={setCountry}
          name="country"
          autoComplete="country"
        />
        <span className={styles.muted}>Value: {country ?? 'null'}</span>
      </Stack>
    </Card>
  );
}

const LABELS: PickerOption[] = [
  {
    value: 'bug',
    label: 'Bug',
    description: 'Something does not work',
    icon: <span className={styles.dot} data-color="danger" />,
  },
  {
    value: 'feature',
    label: 'Feature',
    description: 'A new thing users can do',
    icon: <span className={styles.dot} data-color="primary" />,
  },
  {
    value: 'docs',
    label: 'Docs',
    description: 'Guides, examples and comments',
    icon: <span className={styles.dot} data-color="success" />,
  },
  {
    value: 'design',
    label: 'Design',
    description: 'How it looks and feels',
    icon: <span className={styles.dot} data-color="warning" />,
  },
  {
    value: 'wontfix',
    label: 'Will not fix',
    description: 'Closed on purpose',
    icon: <span className={styles.dot} data-color="gray" />,
  },
];

/**
 * Labels on an issue. With `multiple` the list stays open, so the user can
 * pick several, and the value is a list. `clearable` adds a button that
 * removes them all.
 */
export function MultipleLabels() {
  const [labels, setLabels] = useState<string[]>(['bug', 'design']);

  return (
    <Card className={styles.narrow} title="Search results are empty on iOS">
      <Stack spacing="m" marginTop="s">
        <Picker
          label="Labels"
          options={LABELS}
          multiple
          clearable
          placeholder="No labels"
          value={labels}
          onChange={setLabels}
        />
        <span className={styles.muted}>Value: {JSON.stringify(labels)}</span>
      </Stack>
    </Card>
  );
}

function getTimeZones(): PickerOption[] {
  const zones = Intl.supportedValuesOf?.('timeZone') ?? ['Europe/Oslo'];
  return zones.map((zone) => {
    const [region, ...rest] = zone.split('/');
    const offset =
      new Intl.DateTimeFormat('en', {
        timeZone: zone,
        timeZoneName: 'shortOffset',
      })
        .formatToParts(new Date())
        .find((part) => part.type === 'timeZoneName')?.value ?? '';
    return {
      value: zone,
      label: (rest.length > 0 ? rest.join(', ') : zone).replaceAll('_', ' '),
      description: offset,
      group: rest.length > 0 ? region : 'Other',
    };
  });
}

/**
 * Time zones grouped by region, with the offset from UTC as a description.
 * Options with the same `group` are shown under one heading.
 */
export function TimeZones() {
  const zones = useMemo(getTimeZones, []);
  const [zone, setZone] = useState<string | null>('Europe/Oslo');

  return (
    <div className={styles.narrow}>
      <Picker
        label="Time zone"
        hint="Meetings are shown in this time zone"
        options={zones}
        value={zone}
        onChange={setZone}
      />
    </div>
  );
}

// 10 000 parts in a hardware store: every kind, size, length and finish.
const KINDS = ['Bolt', 'Screw', 'Wood screw', 'Machine screw', 'Threaded rod'];
const THREADS = [
  'M3',
  'M4',
  'M5',
  'M6',
  'M8',
  'M10',
  'M12',
  'M14',
  'M16',
  'M20',
];
const LENGTHS = Array.from({ length: 50 }, (_, index) => 6 + index * 4);
const FINISHES = ['steel', 'stainless', 'zinc plated', 'black'];

const MANY: PickerOption[] = KINDS.flatMap((kind) =>
  THREADS.flatMap((thread) =>
    LENGTHS.flatMap((length) =>
      FINISHES.map((finish) => `${kind} ${thread}x${length}, ${finish}`),
    ),
  ),
).map((label, index) => {
  const sku = `SKU-${String(index + 1).padStart(5, '0')}`;
  return { value: sku, label, description: sku };
});

/**
 * 10 000 parts in a hardware store. Only the first options are rendered,
 * and more are added when the user scrolls, so the list opens at once.
 * Search goes through all of them: try "m8x30".
 */
export function TenThousandOptions() {
  const [part, setPart] = useState<string | null>('SKU-05000');
  return (
    <div className={styles.narrow}>
      <Picker
        label="Part"
        hint={`${MANY.length.toLocaleString('en')} parts`}
        options={MANY}
        value={part}
        onChange={setPart}
      />
    </div>
  );
}

const CUSTOMERS: PickerOption[] = [
  ['Bakeriet på hjørnet AS', 'Bergen'],
  ['Bergen Sykkelservice AS', 'Bergen'],
  ['Fjordlys AS', 'Bergen'],
  ['Fjordlys AS', 'Tromsø'],
  ['Fjordlys Eiendom AS', 'Oslo'],
  ['Havbris Restaurant AS', 'Stavanger'],
  ['Kaffebrenneriet Nord AS', 'Bodø'],
  ['Lofoten Turselskap AS', 'Svolvær'],
  ['Midtbyen Tannlegesenter AS', 'Trondheim'],
  ['Nordlys Bryggeri AS', 'Tromsø'],
  ['Nordvik Bygg AS', 'Ålesund'],
  ['Oslo Blomster AS', 'Oslo'],
  ['Polar Regnskap AS', 'Tromsø'],
  ['Solberg & Dahl Advokater AS', 'Oslo'],
  ['Vestland Rør AS', 'Bergen'],
].map(([label, city], index) => ({
  value: String(1001 + index),
  label: label!,
  description: `${city}, customer ${1001 + index}`,
}));

/**
 * The customer on an order. `options` is a function, so the server does the
 * search and the app does not load thousands of customers first. The value is
 * the customer number, so the two called Fjordlys AS are not mixed up.
 * `selectedOptions` gives the name of the customer that is chosen from the
 * start. Turn on "No network" and open the list to see the error.
 */
export function SearchOnTheServer() {
  const [customer, setCustomer] = useState<string | null>('1004');
  const [offline, setOffline] = useState(false);
  const [askFirst, setAskFirst] = useState(false);

  async function searchCustomers(text: string) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (offline) {
      throw new Error('No network');
    }
    if (text === '' && askFirst) {
      return [];
    }
    const search = text.toLocaleLowerCase('nb');
    return CUSTOMERS.filter(({ label, value }) =>
      `${label} ${value}`.toLocaleLowerCase('nb').includes(search),
    );
  }

  return (
    <Card className={styles.narrow} title="New order">
      <Stack spacing="m" marginTop="s">
        <Picker
          label="Customer"
          hint="Search by name or customer number"
          options={searchCustomers}
          selectedOptions={CUSTOMERS.filter(({ value }) => value === '1004')}
          clearable
          value={customer}
          onChange={setCustomer}
        />
        <span className={styles.muted}>Value: {customer ?? 'null'}</span>
        <Switch
          checked={offline}
          onChange={(e) => setOffline(e.currentTarget.checked)}
        >
          No network
        </Switch>
        <Switch
          checked={askFirst}
          onChange={(e) => setAskFirst(e.currentTarget.checked)}
        >
          Show nothing before the user types
        </Switch>
      </Stack>
    </Card>
  );
}

const SIZES: PickerOption[] = ['XS', 'S', 'M', 'L', 'XL'].map((size) => ({
  value: size,
  label: size,
  disabled: size === 'M',
  description: size === 'M' ? 'Sold out' : undefined,
}));

/**
 * In a form, with `name` and `required`. The value is sent like the value
 * of a native select, and the browser checks `required` before the form is
 * sent. Reset puts back `defaultValue`.
 */
export function InAForm() {
  const [sent, setSent] = useState<string>();
  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSent(JSON.stringify([...data.entries()]));
  };

  return (
    <Card className={styles.narrow} title="Order a sweater">
      <Stack as="form" spacing="m" marginTop="s" onSubmit={onSubmit}>
        <Picker
          label="Size"
          name="size"
          options={SIZES}
          placeholder="Choose a size"
          required
        />
        <Picker
          label="Colors"
          name="colors"
          options={[
            { value: 'red', label: 'Red' },
            { value: 'blue', label: 'Blue' },
            { value: 'green', label: 'Green' },
          ]}
          multiple
          defaultValue={['blue']}
        />
        <Stack horizontal spacing="s">
          <Button type="submit">Send</Button>
          <Button type="reset" variant="outlined">
            Reset
          </Button>
        </Stack>
      </Stack>
      <p className={styles.status} aria-live="polite">
        {sent ? `Sent: ${sent}` : ''}
      </p>
    </Card>
  );
}

/**
 * Picker has the same height as Input and Select, so they line up in a row.
 * Here the postal code is an Input, the country a Select and the delivery
 * option a Picker.
 */
export function NextToOtherFields() {
  return (
    <div className={styles.row}>
      <Input label="Postal code" inputMode="numeric" defaultValue="5013" />
      <Select label="Country" defaultValue="NO">
        <option value="NO">Norway</option>
        <option value="SE">Sweden</option>
        <option value="DK">Denmark</option>
      </Select>
      <Picker
        label="Delivery"
        options={[
          { value: 'pickup', label: 'Pick-up point', icon: '📦' },
          { value: 'home', label: 'Home delivery', icon: '🏠' },
          { value: 'mailbox', label: 'Mailbox', icon: '📬' },
        ]}
        defaultValue="pickup"
      />
    </div>
  );
}
