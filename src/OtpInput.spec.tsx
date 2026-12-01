import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useRef, useState } from 'react';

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
