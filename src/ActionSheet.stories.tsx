import { useState } from 'react';
import {
  HiOutlineArchiveBox,
  HiOutlineDocumentDuplicate,
  HiOutlineStar,
  HiOutlineTrash,
} from 'react-icons/hi2';

import {
  type ActionSheetAppearance,
  ActionSheetProvider,
  useActionSheet,
} from './ActionSheet';
import { Button } from './Button';
import { ConfirmProvider, useConfirm } from './Confirm';
import { Stack } from './Layout';
import { Modal, useModal } from './Modal';
import { SegmentedControl } from './SegmentedControl';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

function Project({ grouped = false }: { grouped?: boolean }) {
  const choose = useActionSheet();
  const confirm = useConfirm();
  const [searchable, setSearchable] = useState(false);
  const [withMessage, setWithMessage] = useState(true);
  const [appearance, setAppearance] = useState<ActionSheetAppearance | 'theme'>(
    grouped ? 'grouped' : 'theme',
  );
  const [result, setResult] = useState('');

  async function more() {
    const action = await choose({
      title: 'Summer trip',
      message: withMessage
        ? 'Shared with 4 people. They see your changes.'
        : undefined,
      searchable,
      appearance: appearance === 'theme' ? undefined : appearance,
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
      <Switch
        checked={withMessage}
        onChange={(event) => setWithMessage(event.currentTarget.checked)}
      >
        Show message
      </Switch>
      <SegmentedControl
        aria-label="Appearance"
        value={appearance}
        onChange={setAppearance}
        options={[
          { value: 'theme', label: 'Theme' },
          { value: 'list', label: 'List' },
          { value: 'grouped', label: 'Grouped' },
        ]}
      />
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
        action to see its ID. Leave Theme selected to follow the app’s theme.
        The iOS theme groups the actions. It also has the native look for sheets
        (<code>sheet.appearance</code>), so pick List there on a phone to see
        it. The <code>message</code> under the title says what the choice is
        about. Delete opens a separate question with <code>useConfirm</code>. On
        a phone, swipe down to cancel.
      </Intro>
      <ConfirmProvider>
        <ActionSheetProvider>
          <Project />
        </ActionSheetProvider>
      </ConfirmProvider>
    </>
  );
}

/**
 * The grouped look, like iOS. On a phone the actions are in a card, with
 * Cancel in its own card below. On a larger screen it is a popover next to
 * More, like on an iPad: click outside or press Escape to cancel. The
 * danger action keeps its red color.
 */
export function Grouped() {
  return (
    <>
      <Intro>
        Set <code>appearance: 'grouped'</code> for one sheet, or for the whole
        app in the theme:{' '}
        <code>
          createTheme({'{'} actionSheet: {'{'} appearance: 'grouped' {'}'} {'}'}
          )
        </code>
        .
      </Intro>
      <ConfirmProvider>
        <ActionSheetProvider>
          <Project grouped />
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
        ['Personal', 'You'],
        ['Design', 'Kari Nordmann'],
        ['Engineering', 'Ola Hansen'],
        ['Finance', 'Ingrid Berg'],
        ['Marketing', 'Kari Nordmann'],
        ['Operations', 'Lars Dahl'],
        ['Partnerships', 'Ingrid Berg'],
        ['Planning', 'Lars Dahl'],
        ['Product', 'Ola Hansen'],
        ['Publishing', 'Åse Lie'],
        ['Research', 'Åse Lie'],
        ['Sales', 'Ingrid Berg'],
        ['Studio', 'Kari Nordmann'],
        ['Support', 'Lars Dahl'],
        ['Travel', 'You'],
      ].map(([name, owner]) => ({
        id: name,
        label: name,
        description: `Owner: ${owner}`,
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
 * More than ten actions turn on search. It finds a workspace by its name or
 * by its owner in the description: try `kari`. Try resizing the window while
 * typing a workspace name. Escape returns focus to Move project in the editor.
 */
export function OverModal() {
  return (
    <ActionSheetProvider>
      <MoveProject />
    </ActionSheetProvider>
  );
}
