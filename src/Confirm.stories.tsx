import { useState } from 'react';
import { HiOutlineEllipsisHorizontal } from 'react-icons/hi2';

import { Alert } from './Alert';
import { Button } from './Button';
import { ConfirmProvider, useConfirm } from './Confirm';
import { DropdownMenu } from './DropdownMenu';
import { Input, useInputState } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Modal, useModal } from './Modal';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

function DeleteRecipeButton() {
  const confirm = useConfirm();
  const [result, setResult] = useState<string>();

  async function remove() {
    const confirmed = await confirm({
      intent: 'danger',
      title: 'Delete the recipe?',
      description: 'Fish soup and its 3 photos will be deleted.',
      confirmLabel: 'Delete recipe',
    });
    setResult(confirmed ? 'The recipe was deleted.' : 'You kept the recipe.');
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Button variant="outlined" intent="danger" onClick={remove}>
        Delete recipe
      </Button>
      {result && <Alert intent="info">{result}</Alert>}
    </Stack>
  );
}

export function Default() {
  return (
    <>
      <Intro>
        <code>useConfirm</code> asks the user before something happens, in one
        line, in place of <code>window.confirm()</code>. It uses the theme, and
        on phones it slides up from the bottom, where the thumb is. Put one{' '}
        <code>ConfirmProvider</code> at the root of the app.
      </Intro>
      <ConfirmProvider>
        <DeleteRecipeButton />
      </ConfirmProvider>
    </>
  );
}

function FileList() {
  const confirm = useConfirm();
  const [files, setFiles] = useState(['Budget', 'Meeting notes', 'Guest list']);

  async function remove(file: string) {
    const confirmed = await confirm({
      intent: 'danger',
      title: `Delete ${file}?`,
      description: 'Everyone you shared the file with loses it too.',
      confirmLabel: 'Delete file',
    });
    if (confirmed) {
      setFiles((list) => list.filter((x) => x !== file));
    }
  }

  return (
    <ListGroup style={{ maxWidth: 420 }}>
      {files.map((file) => (
        <ListGroupItem
          key={file}
          title={file}
          end={
            <DropdownMenu
              arrow={false}
              label={<HiOutlineEllipsisHorizontal aria-hidden />}
              buttonProps={{ variant: 'text', 'aria-label': `Edit ${file}` }}
              items={[
                {
                  label: 'Delete',
                  intent: 'danger',
                  action: () => remove(file),
                },
              ]}
            />
          }
        />
      ))}
    </ListGroup>
  );
}

/**
 * From a menu. The menu item is gone when the question shows, but the
 * question is not, because it lives in the provider.
 */
export function FromMenu() {
  return (
    <ConfirmProvider>
      <FileList />
    </ConfirmProvider>
  );
}

// A fake request that takes a second and a half.
const request = (fails: boolean) =>
  new Promise<void>((resolve, reject) =>
    setTimeout(
      () => (fails ? reject(new Error('No network')) : resolve()),
      1500,
    ),
  );

function DeleteProject() {
  const confirm = useConfirm();
  const [fails, setFails] = useState(true);
  const [result, setResult] = useState<string>();

  async function remove() {
    const isDeleted = await confirm({
      intent: 'danger',
      title: 'Delete the project?',
      description: 'Summer house and its 12 tasks will be deleted.',
      confirmLabel: 'Delete project',
      onConfirm: () => request(fails),
    });
    setResult(isDeleted ? 'The project was deleted.' : 'The project is kept.');
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Switch
        checked={fails}
        onChange={(e) => setFails(e.currentTarget.checked)}
      >
        Make the request fail
      </Switch>
      <Button variant="outlined" intent="danger" onClick={remove}>
        Delete project
      </Button>
      {result && <Alert intent="info">{result}</Alert>}
    </Stack>
  );
}

/**
 * Wait for the server. Give the request to `onConfirm`. The question stays
 * open while it runs, and shows an error when it fails, so the user can try
 * again or cancel. The answer is `true` only when the request is done.
 */
export function WaitForServer() {
  return (
    <ConfirmProvider>
      <DeleteProject />
    </ConfirmProvider>
  );
}

function EditName() {
  const confirm = useConfirm();
  const modal = useModal();
  const name = useInputState('Morning run');

  async function close() {
    const confirmed = await confirm({
      title: 'Close without saving?',
      description: 'The name you typed will be lost.',
      confirmLabel: 'Close without saving',
      cancelLabel: 'Keep editing',
    });
    if (confirmed) {
      modal.dismiss();
    }
  }

  return (
    <>
      <Button onClick={modal.open}>Edit activity</Button>
      <Modal title="Edit activity" isOpen={modal.isOpen} onDismiss={close}>
        <Stack spacing="m">
          <Input label="Name" {...name} />
          <Button onClick={modal.dismiss}>Save</Button>
        </Stack>
      </Modal>
    </>
  );
}

/**
 * On top of a Modal. Try to close it with Escape, the X or a click outside.
 */
export function OverModal() {
  return (
    <ConfirmProvider>
      <EditName />
    </ConfirmProvider>
  );
}
