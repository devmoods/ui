import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type SyntheticEvent, useEffect, useRef } from 'react';
import { onTestFinished } from 'vitest';

import { type PromptOptions, PromptProvider, usePrompt } from './Prompt';

const answers: (string | null)[] = [];

beforeEach(() => {
  answers.length = 0;
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Ask(options: PromptOptions) {
  const prompt = usePrompt();
  return (
    <button
      type="button"
      onClick={async () => {
        answers.push(await prompt(options));
      }}
    >
      Ask
    </button>
  );
}

const askButton = () => screen.getByRole('button', { name: 'Ask' });

test('gives the text, and focus goes to the field and back', async () => {
  const user = userEvent.setup();
  render(
    <PromptProvider>
      <Ask
        title="Rename the album"
        description="Everyone sees the new name."
        label="Name"
        defaultValue="Summer"
        confirmLabel="Rename"
      />
    </PromptProvider>,
  );
  await user.click(askButton());
  const dialog = await screen.findByRole('dialog', {
    name: 'Rename the album',
  });
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });

  expect(field).toHaveFocus();

  await waitFor(() =>
    expect(dialog).toHaveAccessibleDescription('Everyone sees the new name.'),
  );

  // The text is selected, so typing replaces it.
  await user.keyboard('Winter');
  await user.click(screen.getByRole('button', { name: 'Rename' }));
  await waitFor(() => expect(answers).toEqual(['Winter']));
  await waitFor(() => expect(dialog).not.toBeVisible());
  await waitFor(() => expect(askButton()).toHaveFocus());
});

test('the field has focus before the tap is over, so iOS opens the keyboard', () => {
  render(
    <PromptProvider>
      <Ask title="Branch" defaultValue="main" />
    </PromptProvider>,
  );
  let focused: Element | null = null;
  const listener = () => {
    focused = document.activeElement;
  };
  window.addEventListener('click', listener);
  onTestFinished(() => window.removeEventListener('click', listener));

  fireEvent.click(askButton());

  expect(focused).toBe(screen.getByRole('textbox', { name: 'Branch' }));
  expect((focused as unknown as HTMLInputElement).selectionEnd).toBe(4);
});

test('Enter confirms, also an empty text, but not while an input method composes or the key is held', async () => {
  const user = userEvent.setup();
  render(
    <PromptProvider>
      <Ask title="Branch" defaultValue="main" />
    </PromptProvider>,
  );
  await user.click(askButton());
  const field = await screen.findByRole('textbox', { name: 'Branch' });
  await user.keyboard('{Backspace}');

  fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
  // Still held down from the button that asked.
  fireEvent.keyDown(field, { key: 'Enter', repeat: true });
  await act(async () => {});

  expect(answers).toEqual([]);

  await user.keyboard('{Enter}');
  await waitFor(() => expect(answers).toEqual(['']));
});

test.each([
  ['Escape', () => userEvent.keyboard('{Escape}')],
  [
    'Cancel',
    () => userEvent.click(screen.getByRole('button', { name: 'Keep it' })),
  ],
])('%s gives null', async (_, cancel) => {
  render(
    <PromptProvider>
      <Ask title="Branch" defaultValue="main" cancelLabel="Keep it" />
    </PromptProvider>,
  );
  await userEvent.click(askButton());
  await screen.findByRole('dialog');
  await userEvent.keyboard('other');
  await cancel();
  await waitFor(() => expect(answers).toEqual([null]));
});

test('inputProps go to the field, and a rule there must hold', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  const onFocus = vi.fn();
  const ref = vi.fn();
  render(
    <PromptProvider>
      <Ask
        title="Replicas"
        placeholder="1 to 9"
        inputProps={{
          required: true,
          inputMode: 'numeric',
          onKeyDown,
          onFocus,
          ref,
        }}
      />
    </PromptProvider>,
  );
  await user.click(askButton());
  const field = await screen.findByRole('textbox', { name: 'Replicas' });

  expect(field).toHaveAttribute('inputmode', 'numeric');
  expect(field).toHaveAttribute('placeholder', '1 to 9');
  expect(ref).toHaveBeenCalledWith(field);
  expect(onFocus).toHaveBeenCalled();

  await user.keyboard('{Enter}');
  await user.click(screen.getByRole('button', { name: 'Confirm' }));

  expect(answers).toEqual([]);
  expect(screen.getByRole('dialog')).toBeVisible();

  await user.click(field);
  await user.keyboard('3');
  onKeyDown.mockImplementationOnce((event) => event.preventDefault());
  await user.keyboard('{Enter}');

  expect(answers).toEqual([]);

  await user.keyboard('{Enter}');
  await waitFor(() => expect(answers).toEqual(['3']));
});

test('a new question takes the place of the open one, with its own text and focus', async () => {
  const user = userEvent.setup();

  function AskTwice() {
    const prompt = usePrompt();

    const first = async () => {
      answers.push(await prompt({ title: 'First', defaultValue: 'one' }));
    };

    const second = async () => {
      answers.push(await prompt({ title: 'Second', defaultValue: 'two' }));
    };

    // Asked later, as when a timer runs, so not in an event of the user.
    const later = useRef(second);
    useEffect(() => {
      const listener = () => void Promise.resolve().then(later.current);
      document.addEventListener('later', listener);
      return () => document.removeEventListener('later', listener);
    }, []);

    return (
      <button type="button" onClick={first}>
        Ask
      </button>
    );
  }

  render(
    <PromptProvider>
      <AskTwice />
    </PromptProvider>,
  );

  await user.click(askButton());
  await user.keyboard('changed');

  await act(async () => {
    fireEvent(document, createEvent('later', document, {}));
  });

  const field = await screen.findByRole('textbox', { name: 'Second' });

  expect(answers).toEqual([null]);
  expect(field).toHaveValue('two');

  await waitFor(() => expect(field).toHaveFocus());

  await user.keyboard('{Enter}');

  await waitFor(() => expect(answers).toEqual([null, 'two']));
});

test('works when it is asked outside an event', async () => {
  function AskOnMount() {
    const prompt = usePrompt();

    useEffect(() => {
      void prompt({ title: 'Name' }).then((answer) => answers.push(answer));
    }, [prompt]);

    return null;
  }

  const { unmount } = render(
    <PromptProvider>
      <AskOnMount />
    </PromptProvider>,
  );

  const field = await screen.findByRole('textbox', { name: 'Name' });
  await waitFor(() => expect(field).toHaveFocus());

  unmount();

  // It always settles.
  await waitFor(() => expect(answers).toEqual([null]));
});

test('Enter does not send a form around the dialog', async () => {
  const onSubmit = vi.fn((event: SyntheticEvent) => event.preventDefault());
  const user = userEvent.setup();
  render(
    <PromptProvider>
      <form onSubmit={onSubmit}>
        <dialog open>
          <input aria-label="Email" />
          <Ask title="Branch" />
        </dialog>
      </form>
    </PromptProvider>,
  );
  await user.click(askButton());
  const field = await screen.findByRole<HTMLInputElement>('textbox', {
    name: 'Branch',
  });

  expect(field.closest('form')).not.toBeNull();
  expect(field.form).toBeNull();

  await user.keyboard('x{Enter}');
  await waitFor(() => expect(answers).toEqual(['x']));

  expect(onSubmit).not.toHaveBeenCalled();
});

test('without the provider, it says what is missing', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() => render(<Ask title="Name" />)).toThrow(
    'usePrompt must be used inside <PromptProvider>',
  );
});
