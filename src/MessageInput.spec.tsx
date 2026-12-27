// The rules of all form fields are in formControls.conformance.spec.tsx. Sizes,
// and a promise that fails, are in e2e/next/tests/message-input.spec.ts.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ComponentProps, useState } from 'react';

import { MessageInput } from './MessageInput';
import { WithAPicture } from './MessageInput.stories';

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox');

const sendButton = () => screen.getByRole('button', { name: 'Send' });

function setup(props: Partial<ComponentProps<typeof MessageInput>> = {}) {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<MessageInput aria-label="Message" onSubmit={onSubmit} {...props} />);

  return { user, onSubmit };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((onResolve) => {
    resolve = onResolve;
  });

  return { promise, resolve };
}

test('Enter sends the text and empties the field, which keeps focus', async () => {
  const onChange = vi.fn((event) => event.currentTarget.value);
  const { user, onSubmit } = setup({ onChange });

  await user.type(field(), ' Hi there{Enter}');

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith(' Hi there');
  expect(field()).toHaveValue('');
  expect(field()).toHaveFocus();
  // An app that saves a draft gets to know that it is gone.
  expect(onChange).toHaveLastReturnedWith('');
  expect(sendButton()).toHaveAttribute('aria-disabled', 'true');
});

test('the send button sends, and the field keeps focus', async () => {
  const { user, onSubmit } = setup();

  await user.type(field(), 'Hi');
  await user.click(sendButton());

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Hi');
  expect(field()).toHaveFocus();
});

test('the send button does not lose focus when it is used with the keyboard', async () => {
  const { user, onSubmit } = setup();

  await user.type(field(), 'Hi');
  await user.tab();
  await user.keyboard('{Enter}');

  expect(onSubmit).toHaveBeenCalledOnce();
  expect(sendButton()).toHaveFocus();
});

test('a button in start does not take focus from the field', async () => {
  const onAdd = vi.fn();
  const { user } = setup({
    start: (
      <button type="button" onClick={onAdd}>
        Add a picture
      </button>
    ),
  });
  const add = screen.getByRole('button', { name: 'Add a picture' });

  await user.click(field());
  await user.click(add);

  expect(onAdd).toHaveBeenCalledOnce();
  expect(field()).toHaveFocus();

  // It takes focus like other buttons when the user is not typing.
  act(() => field().blur());
  await user.click(add);

  expect(add).toHaveFocus();
});

test('Shift+Enter gives a new line', async () => {
  const { user, onSubmit } = setup();

  await user.type(field(), 'Hi{Shift>}{Enter}{/Shift}there');

  expect(onSubmit).not.toHaveBeenCalled();
  expect(field()).toHaveValue('Hi\nthere');
});

// Safari only marks the last key with keyCode 229.
test.each([{ isComposing: true }, { keyCode: 229 }])(
  'Enter in an input method does not send (%o)',
  (composing) => {
    const { onSubmit } = setup({ defaultValue: 'にほん' });

    // Not prevented, so the input method gets the key.
    expect(fireEvent.keyDown(field(), { key: 'Enter', ...composing })).toBe(
      true,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  },
);

test('Enter that is held down sends once', () => {
  const { onSubmit } = setup({ canSubmit: true });

  fireEvent.keyDown(field(), { key: 'Enter' });
  fireEvent.keyDown(field(), { key: 'Enter', repeat: true });

  expect(onSubmit).toHaveBeenCalledOnce();
});

test('does not send without text, and Enter gives no empty line', async () => {
  const { user, onSubmit } = setup();

  await user.type(field(), '{Enter}  {Enter}');
  await user.click(sendButton());

  expect(onSubmit).not.toHaveBeenCalled();
  expect(field()).toHaveValue('  ');
});

test('canSubmit decides what can be sent', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  const { rerender } = render(
    <MessageInput aria-label="Message" canSubmit onSubmit={onSubmit} />,
  );

  await user.click(sendButton());

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith('');

  rerender(
    <MessageInput aria-label="Message" canSubmit={false} onSubmit={onSubmit} />,
  );
  await user.type(field(), 'Hi{Enter}');
  await user.click(sendButton());

  expect(onSubmit).toHaveBeenCalledOnce();
  expect(field()).toHaveValue('Hi');
});

test('isPending stops sending, but not typing', async () => {
  const { user, onSubmit } = setup({ isPending: true });

  await user.type(field(), 'Hi{Enter}');
  await user.click(sendButton());

  expect(onSubmit).not.toHaveBeenCalled();
  expect(field()).toHaveValue('Hi');
  expect(sendButton()).toHaveAttribute('data-state', 'pending');
});

test('waits for a promise, and then empties the field', async () => {
  const request = deferred();
  const onSubmit = vi.fn(() => request.promise);
  const { user } = setup({ onSubmit });

  await user.type(field(), 'Hi{Enter}{Enter}');

  expect(onSubmit).toHaveBeenCalledOnce();
  expect(field()).toHaveValue('Hi');
  expect(sendButton()).toHaveAttribute('data-state', 'pending');

  await act(async () => request.resolve());

  expect(field()).toHaveValue('');
  expect(sendButton()).not.toHaveAttribute('data-state');
});

test('keeps what the user wrote while the message was sent', async () => {
  const request = deferred();
  const { user } = setup({ onSubmit: () => request.promise });

  await user.type(field(), 'Hi{Enter} again');
  await act(async () => request.resolve());

  expect(field()).toHaveValue('Hi again');
});

test('keeps a new text that is the same as the one that is sent', async () => {
  const request = deferred();
  const onChange = vi.fn();
  const { user } = setup({ onChange, onSubmit: () => request.promise });

  await user.type(field(), 'ok{Enter}');
  await user.clear(field());
  await user.type(field(), 'ok');
  onChange.mockClear();

  await act(async () => request.resolve());

  expect(field()).toHaveValue('ok');
  expect(onChange).not.toHaveBeenCalled();
  expect(sendButton()).not.toHaveAttribute('aria-disabled');
});

test('the app empties a field it controls', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  function Controlled({ empties }: { empties: boolean }) {
    const [text, setText] = useState('');

    return (
      <MessageInput
        aria-label="Message"
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        onSubmit={(value) => {
          onSubmit(value);
          if (empties) {
            setText('');
          }
        }}
      />
    );
  }
  const { rerender } = render(<Controlled empties={false} />);

  await user.type(field(), 'Hi{Enter}');

  expect(onSubmit).toHaveBeenLastCalledWith('Hi');
  expect(field()).toHaveValue('Hi');

  rerender(<Controlled empties />);
  await user.keyboard('{Enter}');

  expect(onSubmit).toHaveBeenCalledTimes(2);
  expect(field()).toHaveValue('');
});

test('does not send the form around it', async () => {
  const user = userEvent.setup();
  const onFormSubmit = vi.fn((event) => event.preventDefault());
  render(
    <form onSubmit={onFormSubmit}>
      <MessageInput aria-label="Message" onSubmit={() => {}} />
    </form>,
  );

  await user.type(field(), 'Hi{Enter}');
  await user.type(field(), 'Hi');
  await user.click(sendButton());

  expect(onFormSubmit).not.toHaveBeenCalled();
});

test('gives onPaste and other props to the field', async () => {
  const onPaste = vi.fn();
  const { user } = setup({ onPaste, name: 'message', placeholder: 'Write' });

  await user.click(field());
  await user.paste('Hi');

  expect(onPaste).toHaveBeenCalledOnce();
  expect(field()).toHaveAttribute('enterkeyhint', 'send');
  expect(field()).toHaveAttribute('name', 'message');
  expect(field()).toHaveAttribute('placeholder', 'Write');
});

describe('after a form reset', () => {
  function setupForm(
    defaultValue?: string,
    onSubmit = vi.fn<(text: string) => unknown>(),
  ) {
    const user = userEvent.setup();
    const onChange = vi.fn((event) => event.currentTarget.value);
    render(
      <form data-testid="form">
        <MessageInput
          aria-label="Message"
          defaultValue={defaultValue}
          onChange={onChange}
          onSubmit={onSubmit}
        />
      </form>,
    );
    // The field knows after all reset handlers have run.
    const reset = () =>
      act(async () => {
        screen.getByTestId<HTMLFormElement>('form').reset();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

    return { user, onSubmit, onChange, reset };
  }

  test('the first text can be sent again, but only once', async () => {
    const { user, onSubmit, onChange, reset } = setupForm('Hi');

    await user.click(field());
    await user.keyboard('{Enter}');

    expect(sendButton()).toHaveAttribute('aria-disabled', 'true');

    await reset();

    expect(field()).toHaveValue('Hi');
    expect(sendButton()).not.toHaveAttribute('aria-disabled');

    onChange.mockClear();
    await user.keyboard('{Enter}{Enter}');

    expect(onSubmit.mock.calls).toEqual([['Hi'], ['Hi']]);
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveLastReturnedWith('');
    expect(sendButton()).toHaveAttribute('aria-disabled', 'true');
  });

  test('the first text stays when the same text was on its way', async () => {
    const request = deferred();
    const { user, onChange, reset } = setupForm(
      'Hi',
      vi.fn(() => request.promise),
    );

    await user.click(field());
    await user.keyboard('{Enter} there');
    await reset();
    onChange.mockClear();

    await act(async () => request.resolve());

    expect(field()).toHaveValue('Hi');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('the same text can be typed again', async () => {
    const { user, onSubmit, reset } = setupForm();

    await user.type(field(), 'x');
    await reset();

    expect(sendButton()).toHaveAttribute('aria-disabled', 'true');

    await user.type(field(), 'x');

    expect(sendButton()).not.toHaveAttribute('aria-disabled');

    await user.click(sendButton());

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('x');
  });
});

test('a text that code has emptied is not sent', async () => {
  const { user, onSubmit } = setup({ defaultValue: 'Hi' });

  field().value = '';
  await user.click(sendButton());

  expect(onSubmit).not.toHaveBeenCalled();
});

test('a press on the empty part of the box goes to the field', async () => {
  const { user } = setup({ start: <span>To Kari</span> });

  await user.click(screen.getByText('To Kari'));

  expect(field()).not.toHaveFocus();

  await user.click(field().parentElement!);

  expect(field()).toHaveFocus();
});

test('the story keeps a picture that is added while a text is sent', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  try {
    render(<WithAPicture />);

    await user.type(field(), 'Hi{Enter}');
    await user.click(screen.getByRole('button', { name: 'Add a picture' }));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(screen.getByRole('listitem')).toHaveTextContent(/^Hi$/);
    expect(screen.getByText('receipt.jpg')).toBeInTheDocument();

    await user.click(sendButton());
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent(
      /^receipt.jpg$/,
    );
    expect(
      screen.queryByRole('button', { name: 'Remove receipt.jpg' }),
    ).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});
