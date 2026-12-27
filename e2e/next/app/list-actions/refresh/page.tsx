'use client';
import { ListGroup, ListGroupItem, PullToRefresh } from '@devmoods/ui';
import { useState } from 'react';

const PEOPLE = Array.from({ length: 24 }, (_, index) => `Person ${index + 1}`);

/** A pull down on the rows refreshes the list. */
export default function Page() {
  const [count, setCount] = useState(0);

  return (
    <PullToRefresh onRefresh={() => setCount((last) => last + 1)}>
      <p>Refreshed {count} times</p>
      <ListGroup aria-label="People">
        {PEOPLE.map((name) => (
          <ListGroupItem
            key={name}
            title={name}
            actions={[{ id: 'mute', label: 'Mute', onSelect: () => {} }]}
          />
        ))}
      </ListGroup>
    </PullToRefresh>
  );
}
