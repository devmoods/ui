import React, { useState } from 'react';

import { Dialog } from './Dialog';
import { Button } from '.';

export default {
  title: 'Dialog',
  component: Dialog
};

export function Basic() {
  const [isOpen, setOpen] = useState(true);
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
