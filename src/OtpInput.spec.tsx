import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity, useRef, useState } from 'react';
import { onTestFinished } from 'vitest';

import { useInputState } from './Input';
import { OtpInput } from './OtpInput';

const boxes = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-hidden] > div')] as HTMLElement[];

const shown = (container: HTMLElement) =>
  boxes(container)
    .map((box) => box.textContent || '_')
    .join('');

test('renders boxes with OTP attributes and fills them on typing until onComplete', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container } = render(
    <OtpInput label="Code" length={4} onComplete={onComplete} />,
  );
  const input = screen.getByLabelText('Code');

  expect(boxes(container)).toHaveLength(4);
  expect(input).toHaveAttribute('autocomplete', 'one-time-code');
  expect(input).toHaveAttribute('inputmode', 'numeric');
  expect(input).toHaveAttribute('pattern', '[0-9]{4}');

  await user.type(input, '012');
  expect(shown(container)).toBe('012_');
  expect(onComplete).not.toHaveBeenCalled();

  await user.keyboard('3');
  expect(shown(container)).toBe('0123');
  expect(input).toHaveValue('0123');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('0123');
});

test('keeps leading zeros, drops disallowed characters on typing or drop, and skips no-op onChange', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<OtpInput label="Code" />);
  await user.type(screen.getByLabelText('Code'), '0a0-1 2');
  expect(screen.getByLabelText('Code')).toHaveValue('0012');
  unmount();

  const onChange = vi.fn();
  const { unmount: unmountNoop } = render(
    <OtpInput label="Code" onChange={onChange} />,
  );
  await user.type(screen.getByLabelText('Code'), 'x');
  expect(onChange).not.toHaveBeenCalled();
  unmountNoop();

  render(<OtpInput label="Code" defaultValue="12" onChange={onChange} />);
  const input = screen.getByLabelText('Code');
  // A drop is not checked before it changes the input.
  fireEvent.change(input, { target: { value: '12ab' } });
  expect(input).toHaveValue('12');
  expect(onChange).not.toHaveBeenCalled();
});

test('pasting cleans formatting, replaces partial or full codes, and ignores non-digits', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container, unmount } = render(
    <OtpInput label="Code" onComplete={onComplete} />,
  );
  await user.click(screen.getByLabelText('Code'));
  await user.paste('123 - 456 789');
  expect(shown(container)).toBe('123456');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('123456');
  unmount();

  for (const [label, before] of [
    ['a partial code', '12'],
    ['a full code', '123456'],
  ] as const) {
    const onChange = vi.fn();
    const onReplaceComplete = vi.fn();
    const { unmount: unmountCase } = render(
      <OtpInput
        label="Code"
        defaultValue={before}
        onChange={onChange}
        onComplete={onReplaceComplete}
      />,
    );
    await user.click(screen.getByLabelText('Code'));
    await user.paste('054 321');
    expect(screen.getByLabelText('Code'), label).toHaveValue('054321');
    expect(onChange, label).toHaveBeenCalledTimes(1);
    expect(onReplaceComplete, label).toHaveBeenCalledExactlyOnceWith('054321');
    unmountCase();
  }

  const onPaste = vi.fn();
  render(<OtpInput label="Code" defaultValue="123456" onPaste={onPaste} />);
  const input = screen.getByLabelText('Code');
  await user.click(input);
  await user.paste('abc');
  expect(input).toHaveValue('123456');
  expect(onPaste).toHaveBeenCalled();
});

test('alphanumeric mode accepts letters and passes parent-transformed value to onComplete', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <OtpInput label="Code" length={4} characters="alphanumeric" />,
  );
  const input = screen.getByLabelText('Code');
  await user.type(input, 'a1-B2');
  expect(input).toHaveValue('a1B2');
  expect(input).toHaveAttribute('inputmode', 'text');
  expect(input).toHaveAttribute('autocapitalize', 'characters');
  unmount();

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

test('works with useInputState and respects controlled values without false completion', async () => {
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
  const { unmount } = render(<Controlled />);
  await user.click(screen.getByLabelText('Code'));
  await user.paste('12-34');
  expect(seen).toEqual(['1234']);
  expect(screen.getByRole('status')).toHaveTextContent('1234');
  unmount();

  const onChange = vi.fn();
  const { unmount: unmountFixed } = render(
    <OtpInput label="Code" value="12" onChange={onChange} />,
  );
  await user.type(screen.getByLabelText('Code'), '3');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Code')).toHaveValue('12');
  unmountFixed();

  const onChangeLast = vi.fn();
  const onComplete = vi.fn();
  render(
    <OtpInput
      label="Code"
      value="12345"
      onChange={onChangeLast}
      onComplete={onComplete}
    />,
  );
  await user.type(screen.getByLabelText('Code'), '6');
  expect(onChangeLast).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Code')).toHaveValue('12345');
  expect(onComplete).not.toHaveBeenCalled();
});

test('treats null value as uncontrolled and sanitizes prop values by length and character set', async () => {
  const user = userEvent.setup();
  const { container, unmount } = render(
    <OtpInput label="Code" length={4} value={null as unknown as string} />,
  );
  expect(shown(container)).toBe('____');
  await user.type(screen.getByLabelText('Code'), '12');
  expect(shown(container)).toBe('12__');
  unmount();

  const { container: propContainer, rerender } = render(
    <OtpInput label="Code" defaultValue="12-34 56" />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;
  expect(input).toHaveValue('123456');
  expect(input.checkValidity()).toBe(true);

  rerender(<OtpInput label="Code" defaultValue="12-34 56" length={4} />);
  expect(shown(propContainer)).toBe('1234');
  expect(input).toHaveValue('1234');
  expect(input.checkValidity()).toBe(true);

  rerender(<OtpInput label="Code" value="9 8-7" onChange={() => {}} />);
  expect(shown(propContainer)).toBe('987___');
  expect(input).toHaveValue('987');
});

test('highlights active and selected boxes while focused and shows caret in empty box', async () => {
  const user = userEvent.setup();
  const { container, unmount } = render(<OtpInput label="Code" length={4} />);
  expect(container.querySelector('[data-active]')).toBeNull();

  await user.type(screen.getByLabelText('Code'), '1');
  expect(boxes(container)[1]).toHaveAttribute('data-active');
  expect(boxes(container)[1].querySelector('span')).not.toBeNull();

  await user.keyboard('{ArrowLeft}');
  expect(boxes(container)[0]).toHaveAttribute('data-active');
  expect(boxes(container)[0].querySelector('span')).toBeNull();

  await user.tab();
  expect(container.querySelector('[data-active]')).toBeNull();
  unmount();

  const { container: selContainer } = render(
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
    boxes(selContainer).map((box) => box.hasAttribute('data-active')),
  ).toEqual([true, true, false, false]);
});

test('replaces characters in a full code, ignores disallowed keys, and handles backspace', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container, unmount } = render(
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
  unmount();

  const onChange = vi.fn();
  render(
    <OtpInput
      label="Code"
      length={4}
      defaultValue="1234"
      onChange={onChange}
    />,
  );
  const fullInput = screen.getByLabelText('Code') as HTMLInputElement;
  await user.click(fullInput);
  await user.keyboard('{ArrowLeft}x');
  expect(fullInput).toHaveValue('1234');
  expect(onChange).not.toHaveBeenCalled();

  await user.keyboard('{Backspace}');
  expect(fullInput).toHaveValue('124');
});

test('arrow keys navigate characters unless prevented or Shift is held', async () => {
  const user = userEvent.setup();
  const { container, unmount } = render(
    <OtpInput label="Code" length={4} defaultValue="1234" />,
  );
  const input = screen.getByLabelText('Code') as HTMLInputElement;
  const selected = (el: HTMLInputElement) => [
    el.selectionStart,
    el.selectionEnd,
  ];

  await user.click(input);
  expect(selected(input)).toEqual([3, 4]);

  await user.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(selected(input)).toEqual([1, 2]);
  expect(boxes(container)[1]).toHaveAttribute('data-active');

  await user.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(selected(input)).toEqual([0, 1]);

  await user.keyboard('{ArrowRight}');
  expect(selected(input)).toEqual([1, 2]);

  await user.keyboard('7');
  expect(input).toHaveValue('1734');

  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(selected(input)).toEqual([3, 4]);
  unmount();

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
  const guarded = screen.getByLabelText('Code') as HTMLInputElement;
  await user.click(guarded);
  await user.keyboard('{ArrowLeft}');
  expect(selected(guarded)).toEqual([3, 4]);
  expect(onKeyDown).toHaveBeenCalled();

  await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
  expect(selected(guarded)).toEqual([3, 4]);
});

test('calls user event handlers and keeps caret when click is prevented', async () => {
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

test('forwards custom attributes and submits the code with a form', async () => {
  const user = userEvent.setup();
  let sent: FormData | null = null;
  render(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        sent = new FormData(e.currentTarget);
      }}
    >
      <OtpInput
        label="Code"
        name="otp"
        length={4}
        pattern="\d+"
        aria-describedby="extra"
      />
      <button type="submit">Log in</button>
    </form>,
  );
  const input = screen.getByLabelText('Code');
  expect(input).toHaveAttribute('pattern', '\\d+');
  expect(input).toHaveAttribute('aria-describedby', 'extra');
  expect(input).toHaveAttribute('name', 'otp');

  await user.type(input, '0042');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  expect(sent!.get('otp')).toBe('0042');
});

test('onComplete runs after render so automatic form submit sees typed or pasted codes', async () => {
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
  const { unmount } = render(<CodeForm />);
  await user.type(screen.getByLabelText('Code'), '012345');
  expect(logIn).toHaveBeenCalledExactlyOnceWith('012345', '012345');

  await user.click(screen.getByLabelText('Code'));
  await user.keyboard('9');
  expect(logIn).toHaveBeenLastCalledWith('012349', '012349');
  unmount();

  logIn.mockClear();
  render(<CodeForm />);
  await user.click(screen.getByLabelText('Code'));
  await user.paste('012 345');
  expect(logIn).toHaveBeenCalledExactlyOnceWith('012345', '012345');
});

test('onComplete does not re-fire when a hidden Activity becomes visible', async () => {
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

test('form reset restores empty or default values, respects cancel, and leaves controlled fields alone', async () => {
  const user = userEvent.setup();
  for (const [label, defaultValue, after] of [
    ['empty', undefined, '______'],
    ['with a default', '12', '12____'],
  ] as const) {
    const { container, unmount } = render(
      <form aria-label="Login">
        <OtpInput label="Code" name="code" defaultValue={defaultValue} />
        <button type="reset">Start over</button>
      </form>,
    );
    const input = screen.getByLabelText('Code');
    await user.click(input);
    await user.keyboard('{Backspace}{Backspace}987654');
    expect(shown(container), label).toBe('987654');

    await user.click(screen.getByRole('button', { name: 'Start over' }));
    await waitFor(() => expect(shown(container), label).toBe(after));
    expect(input, label).toHaveValue(after.replace(/_/g, ''));
    expect(
      new FormData(screen.getByRole('form', { name: 'Login' })).get('code'),
      label,
    ).toBe(after.replace(/_/g, ''));
    unmount();
  }

  const { container: controlledContainer, unmount: unmountControlled } = render(
    <form>
      <OtpInput label="Code" value="1234" onChange={() => {}} />
      <button type="reset">Start over</button>
    </form>,
  );
  await user.click(screen.getByRole('button', { name: 'Start over' }));
  expect(shown(controlledContainer)).toBe('1234__');
  unmountControlled();

  const { container: canceledContainer } = render(
    <form aria-label="Login" onReset={(e) => e.preventDefault()}>
      <OtpInput label="Code" name="code" defaultValue="12" />
      <button type="reset">Start over</button>
    </form>,
  );
  await user.type(screen.getByLabelText('Code'), '3456');
  await user.click(screen.getByRole('button', { name: 'Start over' }));
  // Give a reset that was not canceled time to show.
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  expect(shown(canceledContainer)).toBe('123456');
  expect(
    new FormData(screen.getByRole('form', { name: 'Login' })).get('code'),
  ).toBe('123456');
});

test('form reset tracks dynamic form attribute and works inside a shadow root', async () => {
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
  const { container, rerender, unmount } = render(<Page form="a" />);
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
  unmount();

  const host = document.createElement('div');
  document.body.append(host);
  onTestFinished(() => host.remove());
  const shadowContainer = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(shadowContainer);
  render(
    <form>
      <OtpInput aria-label="Code" defaultValue="12" />
      <button type="reset">Start over</button>
    </form>,
    { container: shadowContainer },
  );
  const shadowInput = shadowContainer.querySelector('input')!;
  await user.click(shadowInput);
  await user.keyboard('{Backspace}{Backspace}987654');
  expect(shadowInput).toHaveValue('987654');

  await user.click(shadowContainer.querySelector('button')!);
  await waitFor(() => expect(shown(shadowContainer)).toBe('12____'));
  expect(shadowInput).toHaveValue('12');
});

test('tapping a box selects that character or moves caret to end', async () => {
  const user = userEvent.setup();
  const onComplete = vi.fn();
  const { container, unmount } = render(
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
  unmount();

  const { container: partialContainer } = render(
    <OtpInput label="Code" length={4} defaultValue="12" />,
  );
  boxes(partialContainer).forEach((box, index) => {
    box.getBoundingClientRect = () =>
      ({ left: index * 48, right: index * 48 + 40 }) as DOMRect;
  });
  const partialInput = screen.getByLabelText('Code') as HTMLInputElement;
  await user.pointer({
    keys: '[MouseLeft]',
    target: partialInput,
    coords: { clientX: 160 },
  });
  expect([partialInput.selectionStart, partialInput.selectionEnd]).toEqual([
    2, 2,
  ]);
});

test('renders left-to-right in RTL pages and maps taps in RTL layout', async () => {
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
  const input = screen.getByLabelText('Code') as HTMLInputElement;
  expect(input.closest('[dir]')).toHaveAttribute('dir', 'ltr');
  expect(
    container.querySelector('[aria-hidden]')!.closest('[dir]'),
  ).toHaveAttribute('dir', 'ltr');

  // As a browser lays out an rtl row: the first box is on the right.
  boxes(container).forEach((box, index) => {
    const left = (3 - index) * 48;
    box.getBoundingClientRect = () => ({ left, right: left + 40 }) as DOMRect;
  });

  await user.pointer({
    keys: '[MouseLeft]',
    target: input,
    coords: { clientX: 2 * 48 + 20 },
  });
  await user.keyboard('9');
  expect(input).toHaveValue('1934');
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('1934');
});
