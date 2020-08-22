import * as React from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Modal, useModalState } from './Modal';

export default {
  title: 'Modal',
  component: Modal
};

export function Basic() {
  const [toggle, modalProps] = useModalState(true);
  return (
    <>
      <Button onClick={toggle}>Open Modal</Button>
      <Modal title="Modal Title" {...modalProps}>
        This is a modal window powered by <a href="#">@reach/dialog</a>. You can
        have a bunch of content here.
        <ul>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>

          <Alert intent="info" title="No need to worry">
            This is for your conveinence.
          </Alert>
        </ul>
        <Button>Send</Button>
      </Modal>
    </>
  );
}
