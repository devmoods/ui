import * as React from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Input } from './Input';
import { Modal, useModalState } from './Modal';

export function Basic() {
  const [toggle, modalProps] = useModalState(false);
  const inputRef = React.useRef<any>();
  return (
    <>
      <Button onClick={toggle}>Open Modal</Button>
      <Modal title="Modal Title" {...modalProps} initialFocusRef={inputRef}>
        You can add a lot of content in this modal.
        <Input ref={inputRef} />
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
