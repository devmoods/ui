import { useEffect, useState } from 'react';
import {
  HiOutlineCog6Tooth,
  HiOutlineDocumentPlus,
  HiOutlineFolder,
  HiOutlineHome,
  HiOutlineMoon,
  HiOutlineTrash,
  HiOutlineUser,
} from 'react-icons/hi2';

import { Button } from './Button';
import {
  CommandPalette,
  type CommandPaletteGroup,
  type CommandPaletteItem,
} from './CommandPalette';
import { Input } from './Input';
import { Stack } from './Layout';
import { Modal } from './Modal';
import { Intro } from './storybook/Playground';
import { useDebounce } from './useDebounce';
import { useQuery } from './useQuery';

export const category = 'layout';

/** Ctrl+K, or ⌘K on a Mac. The palette itself does not listen for keys. */
function useOpenShortcut(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === 'k' &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [setOpen]);
}

export function Default() {
  const [open, setOpen] = useState(false);
  const [newProject, setNewProject] = useState(false);
  const [page, setPage] = useState('Dashboard');
  const [dark, setDark] = useState(false);
  useOpenShortcut(setOpen);

  const go = (label: string, icon: CommandPaletteItem['icon']) => ({
    id: `go-${label}`,
    label,
    icon,
    onSelect: () => setPage(label),
  });
  const items: (CommandPaletteItem | CommandPaletteGroup)[] = [
    {
      label: 'Go to',
      items: [
        go('Dashboard', <HiOutlineHome />),
        go('Projects', <HiOutlineFolder />),
        {
          ...go('Settings', <HiOutlineCog6Tooth />),
          keywords: ['preferences', 'account'],
          description: 'Profile, billing and notifications',
        },
      ],
    },
    {
      label: 'Actions',
      items: [
        {
          id: 'new-project',
          label: 'New project',
          icon: <HiOutlineDocumentPlus />,
          shortcut: 'N',
          onSelect: () => setNewProject(true),
        },
        {
          id: 'dark-mode',
          label: dark ? 'Use light colors' : 'Use dark colors',
          keywords: ['theme', 'dark mode'],
          icon: <HiOutlineMoon />,
          onSelect: () => setDark(!dark),
        },
        {
          id: 'delete',
          label: 'Delete project',
          description: 'Open a project first',
          icon: <HiOutlineTrash />,
          disabled: true,
        },
      ],
    },
  ];

  return (
    <>
      <Intro>
        Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (<kbd>⌘</kbd> + <kbd>K</kbd> on a
        Mac) or the button. Type to search, use the arrow keys and press Enter.
        Settings is also found by “account”. New project opens a modal after the
        palette has closed.
      </Intro>
      <Stack spacing="m" alignItems="flex-start">
        <Button onClick={() => setOpen(true)}>Open command palette</Button>
        <p role="status">
          Page: {page}. Colors: {dark ? 'dark' : 'light'}.
        </p>
      </Stack>
      <CommandPalette
        isOpen={open}
        onDismiss={() => setOpen(false)}
        items={items}
      />
      <Modal
        title="New project"
        isOpen={newProject}
        onDismiss={() => setNewProject(false)}
      >
        <Input label="Project name" />
      </Modal>
    </>
  );
}

const people = [
  'Ada Lovelace',
  'Alan Turing',
  'Barbara Liskov',
  'Edsger Dijkstra',
  'Grace Hopper',
  'Katherine Johnson',
  'Linus Torvalds',
  'Margaret Hamilton',
  'Tim Berners-Lee',
];

// A slow server.
async function findPeople(search: string, signal?: AbortSignal) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 600);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
  const text = search.toLowerCase();
  return people.filter((name) => name.toLowerCase().includes(text));
}

/**
 * The app searches, here on a slow server. `filter={false}` shows the
 * results as they are, and `loading` tells the user they are on the way.
 * While they load, the palette shows no items, so Enter can not run a
 * result for older text.
 */
export function SearchOnTheServer() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState('');
  const debounced = useDebounce(search.trim(), 250);
  const results = useQuery(
    (signal) => findPeople(debounced, signal),
    [debounced],
  );
  // useQuery keeps the last results while it loads. They are for older
  // text, so leave them out, or Enter could open the wrong person.
  const waiting = results.loading || search.trim() !== debounced;

  return (
    <>
      <Stack spacing="m" alignItems="flex-start">
        <Button
          onClick={() => {
            // The search is the app's, so it starts each open empty.
            setSearch('');
            setOpen(true);
          }}
        >
          Find a person
        </Button>
        <p role="status">{chosen && `Opened ${chosen}.`}</p>
      </Stack>
      <CommandPalette
        isOpen={open}
        onDismiss={() => setOpen(false)}
        placeholder="Search people"
        search={search}
        onSearchChange={setSearch}
        filter={false}
        loading={waiting}
        items={
          waiting
            ? []
            : (results.data ?? []).map((name) => ({
                id: name,
                label: name,
                icon: <HiOutlineUser />,
              }))
        }
        onSelect={(item) => setChosen(item.label)}
      />
    </>
  );
}
