import { useState } from 'react';

import { Combobox } from './Combobox';
import { Input } from './Input';

export const category = 'forms';

const users = Array.from(
  new Set([
    'John',
    'Paul',
    'George',
    'Ringo',
    'Mick',
    'Keith',
    'Charlie',
    'Ronnie',
    'Robert',
    'Jimmy',
    'Bonzo',
    'Roger',
    'David',
    'Richard',
    'Nick',
    'Syd',
    'Pete',
    'Keith Moon',
  ]),
).sort();

async function getUsers(searchValue: string) {
  await new Promise((resolve) => setTimeout(resolve, Math.random() * 1000));
  return users.filter((user) =>
    user.toLowerCase().includes(searchValue.toLowerCase()),
  );
}

/**
 * Suggestions from an async search. The user can also pick the text they
 * typed. Arrow keys mark a suggestion while focus stays in the field: type
 * "Ke", press ArrowDown, then type "i" to keep narrowing the list.
 */
export function Basic() {
  const [selectedValue, setSelectedValue] = useState('');
  return (
    <>
      <Combobox
        suggestions={getUsers}
        onChange={setSelectedValue}
        value={selectedValue}
        label="Band member"
        placeholder="For example Keith"
      />
      <pre className="dmk-margin-top-m">
        {JSON.stringify({ selectedValue })}
      </pre>
    </>
  );
}

/** With `children`, your own input is used. Set the label on it. */
export function RegularInput() {
  const [selectedValue, setSelectedValue] = useState('');
  return (
    <>
      <Combobox
        suggestions={users}
        onChange={setSelectedValue}
        value={selectedValue}
        placeholder="For example Keith"
      >
        <Input label="Band member" autoCapitalize="none" type="text" />
      </Combobox>
      <pre className="dmk-margin-top-m">
        {JSON.stringify({ selectedValue })}
      </pre>
    </>
  );
}
