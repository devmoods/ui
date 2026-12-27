import { useState } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { DropdownMenu } from './DropdownMenu';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { PromptProvider, usePrompt } from './Prompt';
import { Intro } from './storybook/Playground';

export const category = 'layout';

function RenameButton() {
  const prompt = usePrompt();
  const [name, setName] = useState('Summer trip');

  async function rename() {
    const answer = await prompt({
      title: 'Rename the album',
      description: 'Everyone you share it with sees the new name.',
      label: 'Name',
      defaultValue: name,
      confirmLabel: 'Rename',
      inputProps: { required: true, maxLength: 40 },
    });
    if (answer != null) {
      setName(answer);
    }
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <Button variant="outlined" onClick={rename}>
        Rename album
      </Button>
      <Alert intent="info">The album is called “{name}”.</Alert>
    </Stack>
  );
}

export function Default() {
  return (
    <>
      <Intro>
        <code>usePrompt</code> asks for a text, in one line, in place of{' '}
        <code>window.prompt()</code>. The text is selected, so the user can type
        a new one at once, and Enter confirms. It is a sheet on phones and a
        dialog on larger screens. Put one <code>PromptProvider</code> at the
        root of the app.
      </Intro>
      <PromptProvider>
        <RenameButton />
      </PromptProvider>
    </>
  );
}

function BoardMenu() {
  const prompt = usePrompt();
  const [name, setName] = useState('Kitchen');

  async function rename() {
    const answer = await prompt({
      title: 'Rename the board',
      label: 'Board name',
      defaultValue: name,
      confirmLabel: 'Rename',
      inputProps: { required: true },
    });
    if (answer != null) {
      setName(answer);
    }
  }

  return (
    <Stack spacing="m" alignItems="flex-start">
      <DropdownMenu
        label="Board"
        items={[
          { label: 'Rename', action: rename },
          { label: 'Clear', action: () => setName('Untitled') },
        ]}
      />
      <Alert intent="info">The board is called “{name}”.</Alert>
    </Stack>
  );
}

/**
 * Ask from an item in a menu. The menu closes, and when the question is
 * answered, focus goes back to the button of the menu.
 */
export function FromMenu() {
  return (
    <PromptProvider>
      <BoardMenu />
    </PromptProvider>
  );
}

function Tags() {
  const prompt = usePrompt();
  const [tags, setTags] = useState(['Dinner', 'Fish']);

  async function add() {
    const tag = await prompt({
      title: 'New tag',
      placeholder: 'Like “Quick”',
      confirmLabel: 'Add',
      appearance: 'native',
    });
    // `null` when the user cancelled, and an empty text when they left it out.
    if (tag?.trim()) {
      setTags((list) => Array.from(new Set([...list, tag.trim()])));
    }
  }

  return (
    <Stack spacing="m" style={{ maxWidth: 420 }}>
      <ListGroup aria-label="Tags">
        {tags.map((tag) => (
          <ListGroupItem key={tag} title={tag} />
        ))}
      </ListGroup>
      <Button onClick={add}>Add a tag</Button>
    </Stack>
  );
}

/**
 * Without a `label`, the title is the name of the field. On a phone this one
 * has the native look of a sheet.
 */
export function AddToList() {
  return (
    <PromptProvider>
      <Tags />
    </PromptProvider>
  );
}
