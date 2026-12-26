'use client';
import {
  Card,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  type ListGroupItemAction,
} from '@devmoods/ui';
import { useState } from 'react';

const names = ['Pin', 'Read', 'Move', 'Archive', 'Delete'];

export default function Page() {
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState(false);

  const actions: ListGroupItemAction[] = names.map((label) => ({
    id: label,
    label,
    onSelect: () => setChosen(label),
  }));

  return (
    <div style={{ display: 'grid', gap: 24, padding: 16 }}>
      <output aria-label="Chosen">{chosen}</output>

      {(['ltr', 'rtl'] as const).map((dir) => (
        <div key={dir} dir={dir} style={{ width: 200 }}>
          <ListGroup aria-label={`Narrow ${dir}`}>
            <ListGroupItem title="Kari" actions={actions} />
          </ListGroup>
        </div>
      ))}

      <Card title="Links">
        <ListGroup as="div" flush data-testid="links">
          <ListGroupItem as="a" href="#plain" title="Plain" />
          <ListGroupItem as="a" href="#empty" title="Empty" actions={[]} />
          <ListGroupItem as="a" href="#some" title="Some" actions={actions} />
        </ListGroup>
      </Card>

      <button onClick={() => setNote((value) => !value)}>Note</button>
      <ListGroup
        appearance="grouped"
        aria-label="Fields"
        footer={note && 'Write a name'}
      >
        <ListGroupItem
          start={<button>Start</button>}
          title={<LinkOverlay href="#field">Field</LinkOverlay>}
          end={<input aria-label="Name" size={6} />}
          actions={actions.slice(0, 2)}
        />
      </ListGroup>
    </div>
  );
}
