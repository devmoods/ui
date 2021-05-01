import * as React from 'react';

import { Dialog } from './Dialog';
import { Button } from '.';

export function Basic() {
  const [isOpen, setOpen] = React.useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open Dialog</Button>
      {isOpen && (
        <Dialog
          title="Are you sure?"
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          intent="danger"
        >
          This can not be undone.
        </Dialog>
      )}
    </>
  );
}
