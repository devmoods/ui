import React, { useState } from 'react';
import { Dialog } from './Dialog';
import { action } from '@storybook/addon-actions';
import { Button } from '.';

export default {
  title: 'Dialog',
  component: Dialog
};

export function Basic() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Do it</Button>
      {isOpen && (
        <Dialog
          title="Are you sure?"
          onCancel={() => setOpen(false)}
          intent="danger"
        >
          This can not be undone.
        </Dialog>
      )}
    </>
  );
}
