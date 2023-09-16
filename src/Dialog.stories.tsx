import * as React from 'react';

import { Button } from './Button';
import { Dialog } from './Dialog';

export function Basic() {
  const [isOpen, setOpen] = React.useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open Dialog</Button>
      <Dialog
        isOpen={isOpen}
        title="Are you sure?"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        intent="danger"
      >
        This can not be undone.
      </Dialog>
    </>
  );
}
