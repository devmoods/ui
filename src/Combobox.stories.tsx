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

export function Basic() {
  const [selectedValue, setSelectedValue] = useState('');
  return (
    <>
      <Combobox
        suggestions={getUsers}
        onChange={setSelectedValue}
        value={selectedValue}
        placeholder="e.g a marathon or 1500 m"
      />
      <pre className="dmk-margin-top-m">
        {JSON.stringify({ selectedValue })}
      </pre>
    </>
  );
}

export function RegularInput() {
  const [selectedValue, setSelectedValue] = useState('');
  return (
    <>
      <Combobox
        suggestions={users}
        onChange={setSelectedValue}
        value={selectedValue}
        placeholder="e.g a marathon or 1500 m"
      >
        <Input autoCapitalize="none" type="text" />
      </Combobox>
      <pre className="dmk-margin-top-m">
        {JSON.stringify({ selectedValue })}
      </pre>
    </>
  );
}
