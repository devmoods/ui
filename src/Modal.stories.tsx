import { useRef } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { CheckboxGroup, useCheckboxGroupState } from './CheckboxGroup';
import { DropdownMenu } from './DropdownMenu';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Modal, useModalState } from './Modal';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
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

/**
 * `sheet` slides the modal up from the bottom. Swipe it down to close it,
 * from the top or from the content when that is scrolled to the top. Let go
 * and it moves on at the speed of the finger. Here it is a sheet on phones
 * and a normal modal from tablets up.
 */
export function BottomSheet() {
  const [toggle, modalProps] = useModalState(false);
  const sort = useRadioGroupState('newest');
  const brands = useCheckboxGroupState([]);

  return (
    <Stack horizontal>
      <Button onClick={toggle}>Sort and filter</Button>
      <Modal
        title="Sort and filter"
        sheet={[true, false, false]}
        {...modalProps}
      >
        <Stack spacing="l">
          <RadioGroup name="sort" aria-label="Sort by" {...sort}>
            <Radio value="newest">Newest first</Radio>
            <Radio value="price-low">Price, low to high</Radio>
            <Radio value="price-high">Price, high to low</Radio>
          </RadioGroup>
          <Switch>Only show items for sale</Switch>
          <CheckboxGroup name="brand" aria-label="Brand" {...brands}>
            {[
              'Acme',
              'Globex',
              'Initech',
              'Hooli',
              'Umbrella',
              'Stark',
              'Wayne',
              'Wonka',
            ].map((brand) => (
              <Checkbox key={brand} value={brand.toLowerCase()}>
                {brand}
              </Checkbox>
            ))}
          </CheckboxGroup>
        </Stack>
        <Modal.Footer>
          <Button onClick={modalProps.onDismiss}>Show 24 results</Button>
        </Modal.Footer>
      </Modal>
    </Stack>
  );
}
