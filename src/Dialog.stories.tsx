import { useState } from 'react';
import { HiOutlineTrash } from 'react-icons/hi2';

import { Alert } from './Alert';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Dialog } from './Dialog';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground() {
  const [isOpen, setOpen] = useState(false);
  const [intent, setIntent] = useState<'none' | 'danger'>('danger');
  const [title, setTitle] = useState(true);

  const code = jsx(
    'Dialog',
    [
      'isOpen={isOpen}',
      title && 'title="Delete the shopping list?"',
      intent !== 'none' && `intent="${intent}"`,
      'confirmLabel="Delete list"',
      'onConfirm={remove}',
      'onCancel={() => setOpen(false)}',
    ],
    'The list “Weekend” and its 14 items will be deleted.',
  );

  return (
    <>
      <Intro>
        A Dialog asks the user to confirm before something happens. Use it for
        actions that are hard to undo, and say exactly what will happen. Use{' '}
        <code>intent=&quot;danger&quot;</code> when something will be lost. Give
        the confirm button a label that says what it does, like “Delete list”,
        not “OK”.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Intent">
              <Toggles
                name="intent"
                value={intent}
                onChange={setIntent}
                options={[
                  ['none', 'None'],
                  ['danger', 'Danger'],
                ]}
              />
            </Control>
            <Switch
              checked={title}
              onChange={(e) => setTitle(e.currentTarget.checked)}
            >
              Title
            </Switch>
          </>
        }
      >
        <Button
          variant="outlined"
          intent={intent}
          onClick={() => setOpen(true)}
        >
          Delete list
        </Button>
        <Dialog
          isOpen={isOpen}
          title={title ? 'Delete the shopping list?' : undefined}
          intent={intent}
          confirmLabel="Delete list"
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        >
          The list “Weekend” and its 14 items will be deleted.
        </Dialog>
      </PlaygroundLayout>
    </>
  );
}

const CUSTOMERS = [
  { id: 1, name: 'Fjord Bakeri AS', invoices: 12, place: 'Ålesund' },
  { id: 2, name: 'Nordlys Kaffebar', invoices: 4, place: 'Tromsø' },
  { id: 3, name: 'Solberg Snekkeri', invoices: 7, place: 'Hamar' },
];

/**
 * Delete from a list. The dialog names the customer and says what goes with
 * it, so the user knows what they confirm. After the delete, an Alert says
 * it is done.
 */
export function DeleteCustomer() {
  const [customers, setCustomers] = useState(CUSTOMERS);
  const [toDelete, setToDelete] = useState<(typeof CUSTOMERS)[number]>();
  const [deleted, setDeleted] = useState<string>();

  return (
    <Stack spacing="m" style={{ maxWidth: 520 }}>
      {deleted && (
        <Alert intent="success" onClose={() => setDeleted(undefined)}>
          {deleted} was deleted.
        </Alert>
      )}
      <ListGroup>
        {customers.map((customer) => (
          <ListGroupItem
            key={customer.id}
            title={customer.name}
            description={`${customer.place} · ${customer.invoices} invoices`}
            end={
              <Button
                variant="text"
                intent="danger"
                aria-label={`Delete ${customer.name}`}
                onClick={() => setToDelete(customer)}
              >
                <HiOutlineTrash aria-hidden />
              </Button>
            }
          />
        ))}
      </ListGroup>
      {customers.length === 0 && (
        <Button variant="outlined" onClick={() => setCustomers(CUSTOMERS)}>
          Bring them back
        </Button>
      )}

      <Dialog
        isOpen={toDelete != null}
        intent="danger"
        title={`Delete ${toDelete?.name}?`}
        confirmLabel="Delete customer"
        onCancel={() => setToDelete(undefined)}
        onConfirm={() => {
          setCustomers((list) => list.filter((c) => c.id !== toDelete?.id));
          setDeleted(toDelete?.name);
          setToDelete(undefined);
        }}
      >
        <p>
          The customer and their {toDelete?.invoices} invoices will be deleted.
          Invoices you have sent are not affected. This can not be undone.
        </p>
      </Dialog>
    </Stack>
  );
}

/**
 * Leave without saving. Nothing dangerous happens to stored data, so the
 * intent is the default.
 */
export function UnsavedChanges() {
  const [name, setName] = useState('Morning run');
  const [saved, setSaved] = useState('Morning run');
  const [isOpen, setOpen] = useState(false);
  const dirty = name !== saved;

  return (
    <Card title="Edit activity" style={{ maxWidth: 420 }}>
      <Stack spacing="m">
        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Stack horizontal spacing="s" alignItems="center">
          <Button disabled={!dirty} onClick={() => setSaved(name)}>
            Save
          </Button>
          <Button
            variant="text"
            onClick={() => (dirty ? setOpen(true) : undefined)}
          >
            Close
          </Button>
          {dirty && <Badge intent="warning">Not saved</Badge>}
        </Stack>
      </Stack>

      <Dialog
        isOpen={isOpen}
        title="Close without saving?"
        confirmLabel="Close without saving"
        cancelLabel="Keep editing"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setName(saved);
          setOpen(false);
        }}
      >
        <p>
          You changed the name to “{name}”. The change will be lost if you close
          now.
        </p>
      </Dialog>
    </Card>
  );
}

/**
 * Confirm and wait for the server. When `onConfirm` returns a promise, the
 * confirm button shows a spinner and can not be clicked again until the
 * promise settles. Close the dialog when the save is done, and handle errors
 * inside `onConfirm`.
 */
export function WaitForSave() {
  const [isOpen, setOpen] = useState(false);
  const [published, setPublished] = useState(false);
  const [fail, setFail] = useState(false);
  const [error, setError] = useState<string>();

  async function publish() {
    setError(undefined);
    try {
      // A fake request that takes two seconds.
      await new Promise((resolve, reject) =>
        setTimeout(
          () => (fail ? reject(new Error('No network')) : resolve(null)),
          2000,
        ),
      );
      setPublished(true);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Switch checked={fail} onChange={(e) => setFail(e.currentTarget.checked)}>
        Make the save fail
      </Switch>
      {published ? (
        <Alert intent="success" onClose={() => setPublished(false)}>
          The recipe is published.
        </Alert>
      ) : (
        <Button onClick={() => setOpen(true)}>Publish recipe</Button>
      )}

      <Dialog
        isOpen={isOpen}
        title="Publish “Fish soup”?"
        confirmLabel="Publish"
        onCancel={() => setOpen(false)}
        onConfirm={publish}
      >
        <Stack spacing="m">
          <p>Everyone who follows you will see the recipe.</p>
          {error && (
            <Alert intent="error">Could not publish: {error}. Try again.</Alert>
          )}
        </Stack>
      </Dialog>
    </Stack>
  );
}
