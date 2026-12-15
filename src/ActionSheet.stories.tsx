import { useState } from 'react';
import {
  HiOutlineArchiveBox,
  HiOutlineDocumentDuplicate,
  HiOutlineStar,
  HiOutlineTrash,
} from 'react-icons/hi2';

import { ActionSheetProvider, useActionSheet } from './ActionSheet';
import { Button } from './Button';
import { ConfirmProvider, useConfirm } from './Confirm';
import { Stack } from './Layout';
import { Modal, useModal } from './Modal';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

function Project() {
  const choose = useActionSheet();
  const confirm = useConfirm();
  const [searchable, setSearchable] = useState(false);
  const [result, setResult] = useState('');

  async function more() {
    const action = await choose({
      title: 'Summer trip',
      searchable,
      actions: [
        { id: 'favorite', label: 'Add to favorites', icon: <HiOutlineStar /> },
        {
          id: 'duplicate',
          label: 'Make a copy',
          description: 'Include all notes and photos',
          icon: <HiOutlineDocumentDuplicate />,
        },
        {
          id: 'archive',
          label: 'Archive',
          disabled: true,
          icon: <HiOutlineArchiveBox />,
        },
        {
          id: 'delete',
          label: 'Delete',
          intent: 'danger',
          icon: <HiOutlineTrash />,
        },
      ],
    });
    if (action === 'delete') {
      const remove = await confirm({
        title: 'Delete Summer trip?',
        description: 'All notes and photos will be lost.',
        intent: 'danger',
        confirmLabel: 'Delete project',
      });
      setResult(remove ? 'Project deleted' : 'Project kept');
    } else {
      setResult(action === null ? 'Cancelled' : `Selected “${action}”`);
    }
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Switch
        checked={searchable}
        onChange={(event) => setSearchable(event.currentTarget.checked)}
      >
        Show search
      </Switch>
      <Button onClick={more}>More</Button>
      <div role="status">{result}</div>
    </Stack>
  );
}

export function Default() {
  return (
    <>
      <Intro>
        Put <code>ActionSheetProvider</code> at the root of the app, then call{' '}
        <code>useActionSheet</code> to offer a choice. Try More and pick an
        action to see its ID. Delete opens a separate question with{' '}
        <code>useConfirm</code>. On a phone, swipe down to cancel.
      </Intro>
      <ConfirmProvider>
        <ActionSheetProvider>
          <Project />
        </ActionSheetProvider>
      </ConfirmProvider>
    </>
  );
}

function MoveProject() {
  const modal = useModal();
  const choose = useActionSheet();
  const [workspace, setWorkspace] = useState('Personal');

  async function move() {
    const destination = await choose({
      title: 'Move to workspace',
      actions: [
        'Personal',
        'Design',
        'Engineering',
        'Finance',
        'Marketing',
        'Operations',
        'Partnerships',
        'Planning',
        'Product',
        'Publishing',
        'Research',
        'Sales',
        'Studio',
        'Support',
        'Travel',
      ].map((name) => ({
        id: name,
        label: name,
        disabled: name === workspace,
      })),
    });
    if (destination !== null) {
      setWorkspace(destination);
    }
  }

  return (
    <>
      <Button onClick={modal.open}>Edit project</Button>
      <Modal
        title="Edit project"
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
      >
        <Stack spacing="m" alignItems="flex-start">
          <p role="status">Summer trip is in {workspace}.</p>
          <Button onClick={move}>Move project</Button>
        </Stack>
      </Modal>
    </>
  );
}

/**
 * More than ten actions turn on search. Try resizing the window while
 * typing a workspace name. Escape returns focus to Move project in the editor.
 */
export function OverModal() {
  return (
    <ActionSheetProvider>
      <MoveProject />
    </ActionSheetProvider>
  );
}
