import { useRef } from 'react';

import { DropdownMenu } from '.';
import { Alert } from './Alert';
import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Modal, useModalState } from './Modal';
import { Tooltip } from './Tooltip';

export function Basic() {
  const [toggle, modalProps] = useModalState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button onClick={toggle}>Open Modal</Button>
      <Modal title="A great modal" {...modalProps} initialFocusRef={inputRef}>
        <Stack>
          You can add a lot of content in this modal.
          <div>
            <DropdownMenu
              items={[
                { label: 'Test', action: () => {} },
                { label: 'Fest', action: () => {} },
              ]}
            />
          </div>
          <div>
            <Tooltip title="This is a tooltip">
              <span>Hover me</span>
            </Tooltip>
          </div>
          <Input ref={inputRef} />
          <ListGroup>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
          </ListGroup>
          <Alert intent="info" title="No need to worry">
            This is for your conveinence.
          </Alert>
          <Button>Send</Button>
        </Stack>
      </Modal>
    </>
  );
}
