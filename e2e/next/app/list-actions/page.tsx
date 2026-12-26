'use client';
import {
  ConfirmProvider,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  useConfirm,
} from '@devmoods/ui';
import { useState } from 'react';

function People() {
  const confirm = useConfirm();
  const [people, setPeople] = useState(['Kari', 'Ola', 'Nora']);

  const remove = (name: string) =>
    setPeople((current) => current.filter((x) => x !== name));

  return (
    <ListGroup appearance="grouped" header="People">
      {people.map((name) => (
        <ListGroupItem
          key={name}
          title={<LinkOverlay href={`#${name}`}>{name}</LinkOverlay>}
          description="A person"
          chevron
          actions={[
            {
              id: 'delete',
              label: 'Delete',
              intent: 'danger',
              onSelect: async () => {
                if (await confirm({ title: `Delete ${name}?` })) {
                  remove(name);
                }
              },
            },
            {
              id: 'archive',
              label: 'Archive',
              intent: 'none',
              fullSwipe: true,
              onSelect: () => remove(name),
            },
          ]}
        />
      ))}
    </ListGroup>
  );
}

export default function Page() {
  return (
    <ConfirmProvider>
      <div style={{ minHeight: '200vh', padding: 16 }}>
        <People />
      </div>
    </ConfirmProvider>
  );
}
