import { useRef } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { DropdownMenu } from './DropdownMenu';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Modal, useModalState } from './Modal';
import { Switch, useSwitchState } from './Switch';
import { Tooltip } from './Tooltip';

export function Basic() {
  const [toggle, modalProps] = useModalState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const title = useSwitchState(true);
  return (
    <Stack>
      <Button onClick={toggle}>Open Modal</Button>
      <Switch {...title}>Show title</Switch>
      <Modal
        title={title.checked ? 'A great modal' : undefined}
        {...modalProps}
        initialFocusRef={inputRef}
      >
        <Stack>
          <Alert>Hello World</Alert>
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
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
            <ListGroupItem>Item A</ListGroupItem>
          </ListGroup>
          <Alert intent="info" title="No need to worry">
            This is for your conveinence.
          </Alert>
          <Modal.Footer>
            <Button>Send</Button>
          </Modal.Footer>
        </Stack>
      </Modal>
    </Stack>
  );
}
