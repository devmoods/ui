import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  Activity,
  createRef,
  type ReactElement,
  StrictMode,
  useRef,
  useState,
} from 'react';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { useInputState } from './Input';
import { OtpInput } from './OtpInput';

const boxes = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-hidden] > div')] as HTMLElement[];

const shown = (container: HTMLElement) =>
  boxes(container)
    .map((box) => box.textContent || '_')
    .join('');

test('shows one box per character', () => {
  const { container } = render(<OtpInput label="Code" length={4} />);

  expect(boxes(container)).toHaveLength(4);
  expect(screen.getByLabelText('Code')).toHaveAttribute(
    'autocomplete',
    'one-time-code',
  );
  expect(screen.getByLabelText('Code')).toHaveAttribute('inputmode', 'numeric');
  expect(screen.getByLabelText('Code')).toHaveAttribute('pattern', '[0-9]{4}');
});

test('typing fills the boxes and calls onComplete once full', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <OtpInput label="Code" length={4} onComplete={onComplete} />,
  );

  await user.type(screen.getByLabelText('Code'), '012');

  expect(shown(container)).toBe('012_');
  expect(onComplete).not.toHaveBeenCalled();

  await user.keyboard('3');

  expect(shown(container)).toBe('0123');
  expect(screen.getByLabelText('Code')).toHaveValue('0123');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('0123');
});

test('keeps leading zeros, and drops letters in a digit code', async () => {
  const user = userEvent.setup();
  render(<OtpInput label="Code" />);

  await user.type(screen.getByLabelText('Code'), '0a0-1 2');

  expect(screen.getByLabelText('Code')).toHaveValue('0012');
});

test('pasting a code with spaces and dashes fills all boxes', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <OtpInput label="Code" onComplete={onComplete} />,
  );

  await user.click(screen.getByLabelText('Code'));
  await user.paste('123 - 456 789');

  expect(shown(container)).toBe('123456');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('123456');
});

test('alphanumeric codes take letters', async () => {
  const user = userEvent.setup();
  render(<OtpInput label="Code" length={4} characters="alphanumeric" />);
  const input = screen.getByLabelText('Code');

  await user.type(input, 'a1-B2');

  expect(input).toHaveValue('a1B2');
  expect(input).toHaveAttribute('inputmode', 'text');
  expect(input).toHaveAttribute('autocapitalize', 'characters');
});

test('works with useInputState and gives the cleaned value to onChange', async () => {
  const user = userEvent.setup();
  const seen: string[] = [];
  function Controlled() {
    const state = useInputState('');
    return (
      <>
        <OtpInput
          label="Code"
          {...state}
          onChange={(e) => {
            seen.push(e.currentTarget.value);
            state.onChange(e);
          }}
        />
        <output>{state.value}</output>
      </>
    );
  }
  render(<Controlled />);

  await user.click(screen.getByLabelText('Code'));
  await user.paste('12-34');

  expect(seen).toEqual(['1234']);
  expect(screen.getByRole('status')).toHaveTextContent('1234');
});

test('a controlled value that the parent does not change stays', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<OtpInput label="Code" value="12" onChange={onChange} />);

  await user.type(screen.getByLabelText('Code'), '3');

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Code')).toHaveValue('12');
});

test('the last digit of a controlled value the parent does not take does not complete it', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onComplete = vi.fn();
  render(
    <OtpInput
      label="Code"
      value="12345"
      onChange={onChange}
      onComplete={onComplete}
    />,
  );

  await user.type(screen.getByLabelText('Code'), '6');

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Code')).toHaveValue('12345');
  expect(onComplete).not.toHaveBeenCalled();
});

test('a key that adds nothing does not call onChange', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<OtpInput label="Code" onChange={onChange} />);

  await user.type(screen.getByLabelText('Code'), 'x');

  expect(onChange).not.toHaveBeenCalled();
});

test('typing in a full code replaces the last character', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <OtpInput
      label="Code"
      length={4}
      defaultValue="1234"
      onComplete={onComplete}
    />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.click(input);

  expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
  expect(boxes(container)[3]).toHaveAttribute('data-active');

  await user.keyboard('9');

  expect(input).toHaveValue('1239');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('1239');

  await user.keyboard('{Backspace}');

  expect(input).toHaveValue('123');
  expect(shown(container)).toBe('123_');
});

test('marks the box at the caret while focused, with a caret in an empty box', async () => {
  const user = userEvent.setup();
  const { container } = render(<OtpInput label="Code" length={4} />);

  expect(container.querySelector('[data-active]')).toBeNull();

  await user.type(screen.getByLabelText('Code'), '1');

  expect(boxes(container)[1]).toHaveAttribute('data-active');
  expect(boxes(container)[1].querySelector('span')).not.toBeNull();

  await user.keyboard('{ArrowLeft}');

  expect(boxes(container)[0]).toHaveAttribute('data-active');
  expect(boxes(container)[0].querySelector('span')).toBeNull();

  await user.tab();

  expect(container.querySelector('[data-active]')).toBeNull();
});

test.each(['altKey', 'ctrlKey', 'metaKey'])(
  'an arrow key with %s in a full code is left to the browser',
  async (modifier) => {
    const user = userEvent.setup();
    render(<OtpInput label="Code" length={4} defaultValue="1234" />);
    const input = screen.getByLabelText('Code');
    await user.click(input);

    expect(fireEvent.keyDown(input, { key: 'ArrowLeft' })).toBe(false);
    expect(
      fireEvent.keyDown(input, { key: 'ArrowLeft', [modifier]: true }),
    ).toBe(true);
  },
);

test('marks every selected box', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <OtpInput label="Code" length={4} defaultValue="12" />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.click(input);
  // jsdom does not grow the selection with Shift and the arrow keys.
  act(() => {
    input.setSelectionRange(0, 2);
    fireEvent.select(input);
  });

  expect(
    boxes(container).map((box) => box.hasAttribute('data-active')),
  ).toEqual([true, true, false, false]);
});

test('calls the user handlers, and a prevented click keeps the caret', async () => {
  const user = userEvent.setup();
  const handlers = {
    onFocus: vi.fn(),
    onBlur: vi.fn(),
    onSelect: vi.fn(),
    onClick: vi.fn((e) => e.preventDefault()),
  };
  render(<OtpInput label="Code" defaultValue="12" {...handlers} />);
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.click(input);
  input.setSelectionRange(0, 0);
  await user.click(input);
  await user.tab();

  expect(handlers.onFocus).toHaveBeenCalledTimes(1);
  expect(handlers.onBlur).toHaveBeenCalledTimes(1);
  expect(handlers.onClick).toHaveBeenCalledTimes(2);
  expect(handlers.onSelect).toHaveBeenCalled();
});

test('label, hint and error describe the input', () => {
  render(
    <OtpInput label="Code" hint="Sent by email" error="Wrong code" disabled />,
  );
  const input = screen.getByLabelText('Code');

  expect(input).toHaveAccessibleDescription('Sent by email Wrong code');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Wrong code');
});

test('keeps the ref, className, style and own props', () => {
  const ref = createRef<HTMLInputElement>();
  const { container } = render(
    <OtpInput
      ref={ref}
      label="Code"
      className="mine"
      style={{ marginTop: 3 }}
      pattern="\d+"
      aria-describedby="extra"
      name="otp"
    />,
  );

  expect(ref.current).toBe(screen.getByLabelText('Code'));
  expect(container.firstChild).toHaveClass('mine');
  expect(container.firstChild).toHaveStyle({ marginTop: '3px' });
  expect(ref.current).toHaveAttribute('pattern', '\\d+');
  expect(ref.current).toHaveAttribute('aria-describedby', 'extra');
  expect(ref.current).toHaveAttribute('name', 'otp');
});

test('two inputs on a page get their own ids', () => {
  function Two() {
    const [a] = useState('');
    return (
      <>
        <OtpInput label="First" defaultValue={a} />
        <OtpInput label="Second" />
      </>
    );
  }
  render(<Two />);

  expect(screen.getByLabelText('First').id).not.toBe(
    screen.getByLabelText('Second').id,
  );
});

test('the code is sent with the form', async () => {
  const user = userEvent.setup();
  let sent: FormData | null = null;
  render(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        sent = new FormData(e.currentTarget);
      }}
    >
      <OtpInput label="Code" name="otp" length={4} />
      <button type="submit">Log in</button>
    </form>,
  );

  await user.type(screen.getByLabelText('Code'), '0042');
  await user.click(screen.getByRole('button', { name: 'Log in' }));

  expect(sent!.get('otp')).toBe('0042');
});

test('arrow keys move between the characters of a full code', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <OtpInput label="Code" length={4} defaultValue="1234" />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;
  const selected = () => [input.selectionStart, input.selectionEnd];

  await user.click(input);

  expect(selected()).toEqual([3, 4]);

  await user.keyboard('{ArrowLeft}{ArrowLeft}');

  expect(selected()).toEqual([1, 2]);
  expect(boxes(container)[1]).toHaveAttribute('data-active');

  await user.keyboard('{ArrowLeft}{ArrowLeft}');

  expect(selected()).toEqual([0, 1]);

  await user.keyboard('{ArrowRight}');

  expect(selected()).toEqual([1, 2]);

  await user.keyboard('7');

  expect(input).toHaveValue('1734');

  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');

  expect(selected()).toEqual([3, 4]);
});

test('arrow keys are left alone when the user prevents them or holds Shift', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
    }
  });
  render(
    <OtpInput
      label="Code"
      length={4}
      defaultValue="1234"
      onKeyDown={onKeyDown}
    />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.click(input);
  await user.keyboard('{ArrowLeft}');

  expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
  expect(onKeyDown).toHaveBeenCalled();

  await user.keyboard('{Shift>}{ArrowRight}{/Shift}');

  expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
});

test('a null value is not controlled, and shows no text', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <OtpInput label="Code" length={4} value={null as unknown as string} />,
  );

  expect(shown(container)).toBe('____');

  await user.type(screen.getByLabelText('Code'), '12');

  expect(shown(container)).toBe('12__');
});

test('onComplete runs after the new value is rendered, so a submit sees it', async () => {
  const user = userEvent.setup();
  const logIn = vi.fn();
  function CodeForm() {
    const form = useRef<HTMLFormElement>(null);
    const code = useInputState('');
    return (
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          logIn(code.value);
        }}
      >
        <OtpInput
          label="Code"
          {...code}
          onComplete={() => form.current?.requestSubmit()}
        />
      </form>
    );
  }
  render(<CodeForm />);

  await user.type(screen.getByLabelText('Code'), '012345');

  expect(logIn).toHaveBeenCalledExactlyOnceWith('012345');

  await user.click(screen.getByLabelText('Code'));
  await user.keyboard('9');

  expect(logIn).toHaveBeenLastCalledWith('012349');
});

test('pasting a whole code sends it on the first automatic submit', async () => {
  const user = userEvent.setup();
  const logIn = vi.fn();
  function CodeForm() {
    const form = useRef<HTMLFormElement>(null);
    const code = useInputState('');
    return (
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          logIn(code.value, new FormData(e.currentTarget).get('code'));
        }}
      >
        <OtpInput
          label="Code"
          name="code"
          {...code}
          onComplete={() => form.current?.requestSubmit()}
        />
      </form>
    );
  }
  render(<CodeForm />);

  await user.click(screen.getByLabelText('Code'));
  await user.paste('012 345');

  expect(logIn).toHaveBeenCalledExactlyOnceWith('012345', '012345');
});

test.each([
  ['a partial code', '12'],
  ['a full code', '123456'],
])('pasting a whole code over %s replaces it', async (_, before) => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onComplete = vi.fn();
  render(
    <OtpInput
      label="Code"
      defaultValue={before}
      onChange={onChange}
      onComplete={onComplete}
    />,
  );

  await user.click(screen.getByLabelText('Code'));
  await user.paste('054 321');

  expect(screen.getByLabelText('Code')).toHaveValue('054321');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('054321');
});

test('pasting text without a digit keeps the selected digit', async () => {
  const user = userEvent.setup();
  const onPaste = vi.fn();
  render(<OtpInput label="Code" defaultValue="123456" onPaste={onPaste} />);
  const input = screen.getByLabelText('Code');

  await user.click(input);
  await user.paste('abc');

  expect(input).toHaveValue('123456');
  expect(onPaste).toHaveBeenCalled();
});

test('a paste the user prevents is left alone', async () => {
  const user = userEvent.setup();
  render(
    <OtpInput
      label="Code"
      defaultValue="12"
      onPaste={(e) => e.preventDefault()}
    />,
  );
  const input = screen.getByLabelText('Code');

  await user.click(input);
  await user.paste('654321');

  expect(input).toHaveValue('12');
});

test.each([
  ['empty', undefined, '______'],
  ['with a default', '12', '12____'],
])('a form reset clears a field that is %s', async (_, defaultValue, after) => {
  const user = userEvent.setup();
  const { container } = render(
    <form aria-label="Login">
      <OtpInput label="Code" name="code" defaultValue={defaultValue} />
      <button type="reset">Start over</button>
    </form>,
  );
  const input = screen.getByLabelText('Code');

  await user.click(input);
  await user.keyboard('{Backspace}{Backspace}987654');

  expect(shown(container)).toBe('987654');

  await user.click(screen.getByRole('button', { name: 'Start over' }));

  await waitFor(() => expect(shown(container)).toBe(after));

  expect(input).toHaveValue(after.replace(/_/g, ''));
  expect(
    new FormData(screen.getByRole('form', { name: 'Login' })).get('code'),
  ).toBe(after.replace(/_/g, ''));
});

test('a form reset does not touch a controlled field', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <form>
      <OtpInput label="Code" value="1234" onChange={() => {}} />
      <button type="reset">Start over</button>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Start over' }));

  expect(shown(container)).toBe('1234__');
});

test('values from props follow the length and the characters', () => {
  const { container, rerender } = render(
    <OtpInput label="Code" defaultValue="12-34 56" />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  expect(input).toHaveValue('123456');
  expect(input.checkValidity()).toBe(true);

  rerender(<OtpInput label="Code" defaultValue="12-34 56" length={4} />);

  expect(shown(container)).toBe('1234');
  expect(input).toHaveValue('1234');
  expect(input.checkValidity()).toBe(true);

  rerender(<OtpInput label="Code" value="9 8-7" onChange={() => {}} />);

  expect(shown(container)).toBe('987___');
  expect(input).toHaveValue('987');
});

test('a key that is not allowed keeps the selected digit', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <OtpInput
      label="Code"
      length={4}
      defaultValue="1234"
      onChange={onChange}
    />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.click(input);
  await user.keyboard('{ArrowLeft}x');

  expect(input).toHaveValue('1234');
  expect(onChange).not.toHaveBeenCalled();

  await user.keyboard('{Backspace}');

  expect(input).toHaveValue('124');
});

test('a tap on a box picks that character', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <OtpInput
      label="Code"
      length={4}
      defaultValue="1234"
      onComplete={onComplete}
    />,
  );
  // Boxes 40px wide with 8px between them.
  boxes(container).forEach((box, index) => {
    box.getBoundingClientRect = () =>
      ({ left: index * 48, right: index * 48 + 40 }) as DOMRect;
  });
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.pointer({
    keys: '[MouseLeft]',
    target: input,
    coords: { clientX: 60 },
  });

  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]);
  expect(boxes(container)[1]).toHaveAttribute('data-active');

  await user.keyboard('9');

  expect(input).toHaveValue('1934');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('1934');

  // Past the last box, the caret goes to the end.
  await user.pointer({
    keys: '[MouseLeft]',
    target: input,
    coords: { clientX: 500 },
  });

  expect([input.selectionStart, input.selectionEnd]).toEqual([3, 4]);
});

test('a tap after the last character of a partial code puts the caret at the end', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <OtpInput label="Code" length={4} defaultValue="12" />,
  );
  boxes(container).forEach((box, index) => {
    box.getBoundingClientRect = () =>
      ({ left: index * 48, right: index * 48 + 40 }) as DOMRect;
  });
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.pointer({
    keys: '[MouseLeft]',
    target: input,
    coords: { clientX: 160 },
  });

  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
});

test('keeps aria-invalid from an error shown outside the field', () => {
  render(
    <>
      <OtpInput label="Code" aria-invalid aria-describedby="code-error" />
      <p id="code-error">Wrong code</p>
    </>,
  );
  const input = screen.getByLabelText('Code');

  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Wrong code');
});

test('onComplete does not run again when a hidden Activity is shown', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  function Page({ mode }: { mode: 'visible' | 'hidden' }) {
    return (
      <Activity mode={mode}>
        <OtpInput label="Code" length={4} onComplete={onComplete} />
      </Activity>
    );
  }
  const { rerender } = render(<Page mode="visible" />);

  await user.type(screen.getByLabelText('Code'), '1234');

  expect(onComplete).toHaveBeenCalledTimes(1);

  rerender(<Page mode="hidden" />);
  rerender(<Page mode="visible" />);

  expect(onComplete).toHaveBeenCalledTimes(1);
});

test('dropped text without a digit changes nothing', () => {
  const onChange = vi.fn();
  render(<OtpInput label="Code" defaultValue="12" onChange={onChange} />);
  const input = screen.getByLabelText('Code');

  // A drop is not checked before it changes the input.
  fireEvent.change(input, { target: { value: '12ab' } });

  expect(input).toHaveValue('12');
  expect(onChange).not.toHaveBeenCalled();
});

test('a read-only field takes no paste', async () => {
  const user = userEvent.setup();
  render(<OtpInput label="Code" defaultValue="12" readOnly />);
  const input = screen.getByLabelText('Code');

  await user.click(input);
  await user.paste('654321');

  expect(input).toHaveValue('12');
});

test('a canceled form reset keeps the code', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <form aria-label="Login" onReset={(e) => e.preventDefault()}>
      <OtpInput label="Code" name="code" defaultValue="12" />
      <button type="reset">Start over</button>
    </form>,
  );

  await user.type(screen.getByLabelText('Code'), '3456');
  await user.click(screen.getByRole('button', { name: 'Start over' }));
  // Give a reset that was not canceled time to show.
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

  expect(shown(container)).toBe('123456');
  expect(
    new FormData(screen.getByRole('form', { name: 'Login' })).get('code'),
  ).toBe('123456');
});

test('a reset follows the form the input belongs to now', async () => {
  const user = userEvent.setup();
  function Page({ form }: { form: string }) {
    return (
      <>
        <form id="a" aria-label="A" />
        <form id="b" aria-label="B" />
        <OtpInput label="Code" form={form} length={4} defaultValue="12" />
      </>
    );
  }
  const { container, rerender } = render(<Page form="a" />);
  rerender(<Page form="b" />);
  const input = screen.getByLabelText('Code');
  const wait = () => act(() => new Promise((r) => setTimeout(r, 10)));

  await user.type(input, '34');
  act(() =>
    (screen.getByRole('form', { name: 'A' }) as HTMLFormElement).reset(),
  );
  await wait();

  expect(shown(container)).toBe('1234');

  act(() =>
    (screen.getByRole('form', { name: 'B' }) as HTMLFormElement).reset(),
  );
  await waitFor(() => expect(shown(container)).toBe('12__'));
});

test('a tap picks the box under it on a right-to-left page', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <div dir="rtl">
      <OtpInput
        label="Code"
        length={4}
        defaultValue="1234"
        onComplete={onComplete}
      />
    </div>,
  );
  // As a browser lays out an rtl row: the first box is on the right.
  boxes(container).forEach((box, index) => {
    const left = (3 - index) * 48;
    box.getBoundingClientRect = () => ({ left, right: left + 40 }) as DOMRect;
  });
  const input = screen.getByLabelText('Code') as HTMLInputElement;

  await user.pointer({
    keys: '[MouseLeft]',
    target: input,
    coords: { clientX: 2 * 48 + 20 },
  });
  await user.keyboard('9');

  expect(input).toHaveValue('1934');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('1934');
});

test('the boxes and the input run left to right', () => {
  const { container } = render(
    <div dir="rtl">
      <OtpInput label="Code" />
    </div>,
  );

  expect(screen.getByLabelText('Code').closest('[dir]')).toHaveAttribute(
    'dir',
    'ltr',
  );
  expect(
    container.querySelector('[aria-hidden]')!.closest('[dir]'),
  ).toHaveAttribute('dir', 'ltr');
});

test('a parent that keeps the code in capitals gets onComplete with them', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  function Upper() {
    const [code, setCode] = useState('');
    return (
      <OtpInput
        label="Code"
        length={4}
        characters="alphanumeric"
        value={code}
        onChange={(e) => setCode(e.currentTarget.value.toUpperCase())}
        onComplete={onComplete}
      />
    );
  }
  render(<Upper />);

  // The last character is a letter, which the parent changes.
  await user.type(screen.getByLabelText('Code'), '12ab');

  expect(screen.getByLabelText('Code')).toHaveValue('12AB');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('12AB');
});

test('a form reset in a shadow root goes back to the default', async () => {
  const user = userEvent.setup();
  const host = document.createElement('div');
  document.body.append(host);
  onTestFinished(() => host.remove());
  const container = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(container);
  render(
    <form>
      <OtpInput aria-label="Code" defaultValue="12" />
      <button type="reset">Start over</button>
    </form>,
    { container },
  );
  const input = container.querySelector('input')!;

  await user.click(input);
  await user.keyboard('{Backspace}{Backspace}987654');

  expect(input).toHaveValue('987654');

  await user.click(container.querySelector('button')!);

  await waitFor(() => expect(shown(container)).toBe('12____'));

  expect(input).toHaveValue('12');
});

describe('before hydration', () => {
  // The server HTML, filled in before React is there.
  const hydrateAfter = async (
    element: ReactElement,
    fill: (input: HTMLInputElement) => void,
  ) => {
    const container = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => container.remove());
    container.innerHTML = renderToString(element);
    fill(container.querySelector('input')!);
    await act(async () => {
      render(element, { container, hydrate: true });
    });
    return container;
  };

  function Controlled(props: { onComplete?: (code: string) => void }) {
    const [code, setCode] = useState('');
    return (
      <OtpInput
        label="Code"
        length={4}
        value={code}
        onChange={(event) => setCode(event.currentTarget.value)}
        {...props}
      />
    );
  }

  test.each([
    ['without value', OtpInput],
    ['with value', Controlled],
  ])('a code filled in is kept and reported once, %s', async (_, Field) => {
    const onComplete = vi.fn();

    const container = await hydrateAfter(
      <StrictMode>
        <Field label="Code" length={4} onComplete={onComplete} />
      </StrictMode>,
      (input) => {
        input.value = '12-34';
      },
    );

    expect(shown(container)).toBe('1234');
    expect(screen.getByLabelText('Code')).toHaveValue('1234');
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('1234');
  });

  test('typing goes on after the first digits', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const container = await hydrateAfter(
      <OtpInput label="Code" length={4} onChange={onChange} />,
      (input) => {
        input.focus();
        input.value = '12';
      },
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(shown(container)).toBe('12__');
    // The box for the next digit is marked.
    expect(boxes(container)[2]).toHaveAttribute('data-active');

    await user.keyboard('3');

    expect(shown(container)).toBe('123_');
  });

  test.each([
    { text: '12-34', caret: [5, 5], active: 3, next: '1239' },
    { text: '1-23', caret: [2, 3], active: 1, next: '193' },
    { text: '1-23', caret: [2, 2], active: 1, next: '1923' },
  ] as const)(
    'typing goes on from the caret: %o',
    async ({ text, caret, active, next }) => {
      const user = userEvent.setup();
      const onComplete = vi.fn();
      const container = await hydrateAfter(
        <OtpInput label="Code" length={4} onComplete={onComplete} />,
        (input) => {
          input.focus();
          input.value = text;
          input.setSelectionRange(caret[0], caret[1]);
        },
      );
      const marked = [...boxes(container)].findIndex((box) =>
        box.hasAttribute('data-active'),
      );

      expect(marked).toBe(active);

      await user.keyboard('9');

      expect(screen.getByLabelText('Code')).toHaveValue(next);
      expect(shown(container)).toBe(next.padEnd(4, '_'));

      // Each whole code once.
      const codes = [text.replace('-', ''), next];

      expect(onComplete.mock.calls.flat()).toEqual(
        codes.filter((code) => code.length === 4),
      );
    },
  );

  test('text without a digit is removed, and calls nothing', async () => {
    const onChange = vi.fn();

    await hydrateAfter(
      <OtpInput label="Code" length={4} onChange={onChange} />,
      (input) => {
        input.value = 'ab';
      },
    );

    expect(screen.getByLabelText('Code')).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });
});
