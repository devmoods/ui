import styles from './Combobox.stories.module.scss';

import { useState } from 'react';

import { Card } from './Card';
import { Combobox } from './Combobox';
import { Input } from './Input';
import { Stack } from './Layout';
import { Text } from './Text';

export const category = 'forms';

const COMPANIES = [
  'Bakeriet på hjørnet AS',
  'Bergen Sykkelservice AS',
  'Fjordlys AS',
  'Fjordlys Eiendom AS',
  'Havbris Restaurant AS',
  'Kaffebrenneriet Nord AS',
  'Lofoten Turselskap AS',
  'Midtbyen Tannlegesenter AS',
  'Nordlys Bryggeri AS',
  'Nordvik Bygg AS',
  'Oslo Blomster AS',
  'Polar Regnskap AS',
  'Sjøsprøyt Seilskole AS',
  'Solberg & Dahl Advokater AS',
  'Stavanger Elektro AS',
  'Tromsø Taxi AS',
  'Vestland Rør AS',
];

// A slow search on the server, like a company register.
async function searchCompanies(text: string) {
  await new Promise((resolve) =>
    setTimeout(resolve, 300 + Math.random() * 500),
  );
  const search = text.trim().toLocaleLowerCase('nb');
  return COMPANIES.filter((company) =>
    company.toLocaleLowerCase('nb').includes(search),
  );
}

/**
 * The customer on an invoice. `suggestions` is an async function that
 * searches the server as the user types. The user can also keep a name that
 * is not in the list, for a new customer. Arrow keys mark a suggestion while
 * focus stays in the field: type "fjord", press ArrowDown, then type " e" to
 * keep narrowing the list.
 */
export function Customer() {
  const [customer, setCustomer] = useState('');

  return (
    <Stack spacing="s" className={styles.narrow}>
      <Combobox
        label="Customer"
        hint="Search by company name, or type a new one"
        placeholder="For example Fjordlys"
        suggestions={searchCompanies}
        value={customer}
        onChange={setCustomer}
      />
      <Text muted>
        {COMPANIES.includes(customer)
          ? 'Existing customer'
          : customer.trim()
            ? 'New customer. We ask for the address on the next step.'
            : 'No customer yet'}
      </Text>
    </Stack>
  );
}

const JOB_TITLES = [
  'Accountant',
  'Baker',
  'Carpenter',
  'Chef',
  'Dentist',
  'Designer',
  'Developer',
  'Electrician',
  'Engineer',
  'Lawyer',
  'Nurse',
  'Plumber',
  'Project manager',
  'Teacher',
  'Waiter',
];

/**
 * Free text with a short list to pick from. A list is searched without case
 * or accents. `renderCreateOption` sets the text of the option that keeps
 * what the user typed.
 */
export function JobTitle() {
  const [title, setTitle] = useState('');

  return (
    <div className={styles.narrow}>
      <Combobox
        label="Job title"
        suggestions={JOB_TITLES}
        value={title}
        onChange={setTitle}
        renderCreateOption={(value) => (
          <>
            Use “<strong>{value}</strong>” as your title
          </>
        )}
      />
    </div>
  );
}

const CITIES = [
  'Bergen',
  'Bodø',
  'Drammen',
  'Fredrikstad',
  'Kristiansand',
  'Oslo',
  'Sandnes',
  'Stavanger',
  'Tromsø',
  'Trondheim',
  'Ålesund',
];

/**
 * With `children`, your own input is used instead of the search field. Set
 * the label, hint and other props on that input. Here it is a plain Input
 * in an address form, so it looks like the fields next to it. The list
 * opens over the edge of the Card.
 */
export function OwnInput() {
  const [city, setCity] = useState('');

  return (
    <Card title="Delivery address" className={styles.narrow}>
      <Stack spacing="m" className="dmk-margin-top-m">
        <Input label="Street address" defaultValue="Strandkaien 4" />
        <div className={styles.row}>
          <Input label="Postal code" inputMode="numeric" defaultValue="5013" />
          <Combobox suggestions={CITIES} value={city} onChange={setCity}>
            <Input label="City" autoComplete="off" />
          </Combobox>
        </div>
      </Stack>
    </Card>
  );
}
