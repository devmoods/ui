import { cleanup, render, screen } from '@testing-library/react';
import { type ComponentType } from 'react';
import { MemoryRouter } from 'react-router';

import { type StoryProps } from './App';

import { ToastProvider } from '../Toast';

// Every button and field in the stories must have a name, so a screen
// reader can say what it is. People copy from the stories, and the
// components should give their own buttons a name.

// @ts-expect-error: vite glob import
const globbed = import.meta.glob('../**/*.stories.tsx', {
  eager: true,
});
const modules = globbed as Record<string, Record<string, unknown>>;

const ROLES = [
  'button',
  'link',
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'spinbutton',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
] as const;

const action = () => () => {};

function getStories(mod: Record<string, unknown>) {
  return Object.entries(mod).filter(
    (entry): entry is [string, ComponentType<StoryProps>] =>
      typeof entry[1] === 'function' && /^[A-Z]/.test(entry[0]),
  );
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // Some stories show errors on purpose, like the ErrorBoundary and Image
  // fallback stories. This test is only about names.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterAll(() => {
  vi.restoreAllMocks();
});

const BATCH_SIZE = 10;
const storyFiles = Object.keys(modules).sort();
const batches: [string, string[]][] = [];
for (let i = 0; i < storyFiles.length; i += BATCH_SIZE) {
  const slice = storyFiles.slice(i, i + BATCH_SIZE);
  const label = `${slice[0].replace(/^\.\.\//, '')} .. ${slice.at(-1)!.replace(/^\.\.\//, '')}`;
  batches.push([label, slice]);
}

test.each(batches)('every control has an accessible name (%s)', (_, files) => {
  const unnamed: string[] = [];

  for (const file of files) {
    for (const [name, Story] of getStories(modules[file])) {
      render(
        <ToastProvider>
          <MemoryRouter>
            <Story action={action} />
          </MemoryRouter>
        </ToastProvider>,
        // A story may throw on the first render and not on the next, like
        // the random ErrorBoundary story. React then reports that it
        // recovered, and Vitest takes that report as an unhandled error.
        { onRecoverableError: () => {} },
      );

      for (const role of ROLES) {
        for (const element of screen.queryAllByRole(role, {
          name: (accessibleName) => accessibleName.trim() === '',
        })) {
          unnamed.push(
            `${file} :: ${name}: ${element.outerHTML.slice(0, 120)}`,
          );
        }
      }

      cleanup();
    }
  }

  expect(unnamed).toEqual([]);
});
