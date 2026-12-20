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
import { useToast } from './Toast';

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

/**
 * A short question with one field. Tap the name on a phone to see the
 * sheet move up with the keyboard. The buttons stay within reach.
 */
export function RenameList() {
  const [name, setName] = useState('Weekend');
  const [draft, setDraft] = useState(name);
  const [open, setOpen] = useState(false);

  return (
    <Stack spacing="s" alignItems="flex-start">
      <span>{name}</span>
      <Button
        variant="outlined"
        onClick={() => {
          setDraft(name);
          setOpen(true);
        }}
      >
        Rename list
      </Button>
      <Dialog
        sheet
        title="Rename list"
        isOpen={open}
        confirmLabel="Rename"
        onConfirm={() => {
          setName(draft);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      >
        <Input
          label="List name"
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
        />
      </Dialog>
    </Stack>
  );
}

const CUSTOMERS = [
  { id: 1, name: 'Fjord Bakeri AS', invoices: 12, place: 'Ålesund' },
  { id: 2, name: 'Nordlys Kaffebar', invoices: 4, place: 'Tromsø' },
  { id: 3, name: 'Solberg Snekkeri', invoices: 7, place: 'Hamar' },
];

/**
 * Delete from a list. The dialog names the customer and says what goes with
 * it, so the user knows what they confirm. That text is the `description`,
 * so screen readers read it with the title. After the delete, a toast says it
 * is done. Screen readers read toasts, as they go in a live region that is
 * always on the page.
 */
export function DeleteCustomer() {
  const toast = useToast();
  const [customers, setCustomers] = useState(CUSTOMERS);
  // Kept while the dialog fades out, so its text stays the same.
  const [toDelete, setToDelete] = useState(CUSTOMERS[0]);
  const [isOpen, setOpen] = useState(false);

  return (
    <Stack spacing="m" style={{ maxWidth: 520 }}>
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
                icon={<HiOutlineTrash />}
                aria-label={`Delete ${customer.name}`}
                onClick={() => {
                  setToDelete(customer);
                  setOpen(true);
                }}
              />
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
        isOpen={isOpen}
        intent="danger"
        title={`Delete ${toDelete.name}?`}
        description={`The customer and their ${toDelete.invoices} invoices will be deleted. Invoices you have sent are not affected. This can not be undone.`}
        confirmLabel="Delete customer"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setCustomers((list) => list.filter((c) => c.id !== toDelete.id));
          toast({
            title: `${toDelete.name} was deleted`,
            description: null,
          });
          setOpen(false);
        }}
      />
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
  const toast = useToast();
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
      toast({ title: 'The recipe is published', description: null });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Switch checked={fail} onChange={(e) => setFail(e.currentTarget.checked)}>
        Make the save fail
      </Switch>
      <Button disabled={published} onClick={() => setOpen(true)}>
        {published ? 'Published' : 'Publish recipe'}
      </Button>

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
