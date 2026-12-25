import { useState } from 'react';

import {
  Button,
  DropdownMenu,
  Input,
  Modal,
  Stack,
  Text,
  useConfirm,
  useModal,
  useToast,
} from '../../../index';

export function ProjectActions() {
  const [name, setName] = useState('Summer house');
  const editor = useModal();
  const confirm = useConfirm();
  const toast = useToast();

  async function leave() {
    const confirmed = await confirm({
      intent: 'danger',
      title: `Leave ${name}?`,
      description: 'You need a new invite to come back.',
      confirmLabel: 'Leave project',
    });
    if (confirmed) {
      toast({ title: `You left ${name}` });
    }
  }

  return (
    <Stack horizontal alignItems="center" justifyContent="space-between">
      <Text as="h3" variant="title3">
        {name}
      </Text>
      <DropdownMenu
        label="Actions"
        items={[
          { label: 'Rename', action: editor.open },
          { label: null, separator: true },
          { label: 'Leave', intent: 'danger', action: leave },
        ]}
      />
      <Modal
        title="Rename project"
        isOpen={editor.isOpen}
        onDismiss={editor.dismiss}
        sheet={[true, false, false]}
      >
        <Stack
          as="form"
          spacing="m"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setName(String(data.get('name')));
            editor.dismiss();
          }}
        >
          <Input label="Name" name="name" defaultValue={name} required />
          <Stack horizontal justifyContent="flex-end" spacing="s">
            <Button variant="text" onClick={editor.dismiss}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </Stack>
        </Stack>
      </Modal>
    </Stack>
  );
}
