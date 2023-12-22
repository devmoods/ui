import { useState } from 'react';

import { Combobox } from './Combobox';

export function Basic() {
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

  const [selectedValue, setSelectedValue] = useState('');
  return (
    <>
      <Combobox
        suggestions={users}
        onChange={setSelectedValue}
        value={selectedValue}
      />
      <pre className="dmk-margin-top-m">
        {JSON.stringify({ selectedValue })}
      </pre>
    </>
  );
}
