'use client';

import { Button, Input, Modal } from '@devmoods/ui';
import { useState } from 'react';

const longTitle = Array.from({ length: 12 }, () => 'A very long row name').join(
  ' ',
);

// A right drawer with a form, content wider than the drawer, and a second
// drawer opened from it. "Edit long" gives it a title of many lines.
export default function Page() {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const [team, setTeam] = useState(false);

  return (
    <main>
      <Button
        onClick={() => {
          setLong(false);
          setOpen(true);
        }}
      >
        Edit Kari
      </Button>
      <Button
        onClick={() => {
          setLong(true);
          setOpen(true);
        }}
      >
        Edit long
      </Button>
      <Modal
        title={long ? longTitle : 'Kari'}
        placement="right"
        isOpen={open}
        onDismiss={() => setOpen(false)}
      >
        <Input label="Name" defaultValue="Kari" />
        <div data-testid="wide" style={{ width: 900, padding: '16px 0' }}>
          Content wider than the drawer
        </div>
        <Button onClick={() => setTeam(true)}>Choose team</Button>
        <Modal
          title="Team"
          placement="right"
          isOpen={team}
          onDismiss={() => setTeam(false)}
        >
          <p data-testid="team">Pick a team.</p>
        </Modal>
        <Input label="Notes" />
        <Modal.Footer>
          <Button onClick={() => setOpen(false)}>Save</Button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}
