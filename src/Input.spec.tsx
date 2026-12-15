import styles from './Input.module.scss';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Input, useInputState, type InputProps } from './Input';
import { SharedError } from './Input.stories';

const defaultProps: InputProps = {};

describe('<Input />', () => {
  test('default', async () => {
    render(<Input {...defaultProps} className="bar" inputClassName="foo" />);

    const element = await screen.findByRole('textbox');

    expect(element).toMatchInlineSnapshot(`
      <input
        aria-describedby=""
        aria-invalid="false"
        class="_input_650993 foo"
        id="_r_0_"
      />
    `);
  });

  test.each([true, false])('onChange (disabled=%s)', async (disabled) => {
    const onChange = vi.fn();

    render(<Input {...defaultProps} onChange={onChange} disabled={disabled} />);

    const element = await screen.findByRole('textbox');
    await userEvent.type(element, 'hello');

    if (disabled) {
      expect(element).toHaveAttribute('disabled');
      expect(onChange).not.toHaveBeenCalled();
    } else {
      expect(element).not.toHaveAttribute('disabled');
      expect(onChange).toHaveBeenCalledTimes(5);
    }
  });

  test('ref prop', () => {
    const ref = createRef<HTMLInputElement>();

    render(<Input {...defaultProps} ref={ref} />);

    expect(ref.current?.nodeName).toEqual('INPUT');
  });

  test('as={}', async () => {
    render(<Input {...defaultProps} as="textarea" />);

    const element = screen.getByRole('textbox');
    expect(element.tagName).toEqual('TEXTAREA');
  });

  test.each([true, false])('multiline=%s', async (multiline) => {
    render(<Input {...defaultProps} multiline={multiline} />);

    const element = await screen.findByRole('textbox');
    expect(element.tagName).toEqual(multiline ? 'TEXTAREA' : 'INPUT');
  });

  test('multiline takes textarea props like rows', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLTextAreaElement>();
    const onChange = vi.fn((e: React.ChangeEvent<HTMLTextAreaElement>) =>
      e.currentTarget.value.toUpperCase(),
    );
    render(
      <Input
        label="Message"
        multiline
        rows={6}
        ref={ref}
        onChange={onChange}
      />,
    );

    const element = screen.getByRole('textbox', { name: 'Message' });
    expect(element).toHaveAttribute('rows', '6');
    expect(ref.current).toBe(element);

    await user.type(element, 'Hi');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  test('autoGrow gives the number of rows to the CSS', () => {
    render(<Input label="Message" multiline autoGrow rows={3} />);

    const element = screen.getByRole('textbox', { name: 'Message' });
    expect(element).toHaveClass(styles.autoGrow);
    expect(element).toHaveStyle({ '--Input-rows': '3' });
    expect(element).not.toHaveAttribute('autoGrow');
  });

  test('autoGrow can be turned off', () => {
    render(
      <Input
        label="Message"
        multiline
        autoGrow={false}
        autoGrowMaxHeight="8rem"
        rows={3}
      />,
    );

    const element = screen.getByRole('textbox', { name: 'Message' });
    expect(element).not.toHaveClass(styles.autoGrow);
    expect(element).not.toHaveAttribute('style');
    expect(element).not.toHaveAttribute('autoGrowMaxHeight');
  });

  test('autoGrow keeps the textarea ref and input handlers when pasting', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLTextAreaElement>();
    const onChange = vi.fn();
    const onInput = vi.fn();
    const { unmount } = render(
      <Input
        multiline
        autoGrow
        autoGrowMaxHeight={120}
        ref={ref}
        onInput={onInput}
        onChange={onChange}
      />,
    );
    const field = screen.getByRole('textbox');
    expect(ref.current).toBe(field);
    expect(field).not.toHaveAttribute('autoGrowMaxHeight');
    expect(field.style.getPropertyValue('--Input-max-height')).toBe('120px');
    await user.click(field);
    await user.paste('One\nTwo');
    expect(field).toHaveValue('One\nTwo');
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    unmount();
    expect(ref.current).toBeNull();
  });

  test('native field sizing leaves the height to the browser', async () => {
    const user = userEvent.setup();
    const measure = vi.fn();
    const detach = vi.fn();
    const { unmount } = render(
      <Input
        multiline
        autoGrow
        ref={(field) => {
          if (field) {
            field.style.setProperty('field-sizing', 'content');
            Object.defineProperty(field, 'scrollHeight', { get: measure });
            return detach;
          }
        }}
      />,
    );
    await user.type(screen.getByRole('textbox'), 'Hi{Enter}there');
    expect(measure).not.toHaveBeenCalled();
    unmount();
    expect(detach).toHaveBeenCalledOnce();
  });

  test('autoGrow measures only the value accepted by a controlled textarea', async () => {
    const user = userEvent.setup();
    const input = (value: string) => (
      <Input as="textarea" autoGrow value={value} onChange={() => {}} />
    );
    const { rerender } = render(input('One'));
    const field = screen.getByRole('textbox');
    const measure = vi.fn(() => 100);
    Object.defineProperty(field, 'scrollHeight', { get: measure });
    await user.type(field, '{Enter}');
    expect(field).toHaveValue('One');
    expect(measure).not.toHaveBeenCalled();
    rerender(input('One\nTwo'));
    expect(measure).toHaveBeenCalledOnce();
  });

  test('turning off autoGrow stops measuring and cancels pending resizes', async () => {
    const user = userEvent.setup();
    const original = globalThis.ResizeObserver;
    const disconnect = vi.fn();
    let resize: (width: number) => void;
    globalThis.ResizeObserver = class {
      constructor(callback: ResizeObserverCallback) {
        resize = (width) =>
          callback([{ contentRect: { width } } as ResizeObserverEntry], this);
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    };
    try {
      const { rerender } = render(<Input multiline autoGrow />);
      const field = screen.getByRole('textbox');
      const measure = vi.fn(() => 100);
      Object.defineProperty(field, 'scrollHeight', { get: measure });
      resize!(120);
      resize!(120);
      rerender(<Input multiline />);
      expect(disconnect).toHaveBeenCalledOnce();
      await new Promise(requestAnimationFrame);
      await user.type(field, 'Hi');
      expect(measure).not.toHaveBeenCalled();
      expect(field.style.height).toBe('');
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  test('id={} names the field and its container', () => {
    const { container } = render(<Input label="Name" id="name" />);

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'id',
      'name',
    );
    expect(container.firstChild).toHaveAttribute('id', 'name-container');
  });

  test('a single line input does not take textarea props', () => {
    // @ts-expect-error `rows` only works with `multiline`
    render(<Input label="Name" rows={6} />);

    expect(screen.getByRole('textbox')).toHaveProperty('tagName', 'INPUT');
  });

  test('label={}', () => {
    render(<Input {...defaultProps} label="Username" />);

    const element = screen.getByRole('textbox');
    const label = screen.getByText('Username');

    expect(label?.tagName).toEqual('LABEL');

    expect(label.getAttribute('for')).toEqual(element.id);
  });

  test('hint={}', () => {
    render(<Input {...defaultProps} hint="A long one" />);

    const element = screen.getByRole('textbox');
    const hint = screen.getByText('A long one');

    expect(element.getAttribute('aria-describedby')).toContain(hint.id);
  });

  test('error={}', () => {
    render(<Input {...defaultProps} error="Too long" />);

    const element = screen.getByRole('textbox');
    const error = screen.getByRole('alert');

    expect(element.getAttribute('aria-describedby')).toContain(error.id);
    expect(element).toHaveAttribute('aria-invalid', 'true');
  });

  test.each([true, 'true'] as const)(
    'keeps aria-invalid={%j} from an error shown outside the field',
    (ariaInvalid) => {
      render(
        <>
          <Input
            label="Email"
            aria-invalid={ariaInvalid}
            aria-describedby="email-error"
          />
          <p id="email-error">Email is taken</p>
        </>,
      );
      const element = screen.getByRole('textbox', { name: 'Email' });

      expect(element).toHaveAttribute('aria-invalid', 'true');
      expect(element).toHaveAccessibleDescription('Email is taken');
      // The field shows the error border too, like Select and Picker.
      expect(element.closest(`.${styles.root}`)).toHaveAttribute(
        'data-error',
        'true',
      );
    },
  );

  test('aria-invalid="false" does not show the error border', () => {
    render(<Input aria-label="Email" aria-invalid="false" />);
    const element = screen.getByRole('textbox');

    expect(element).toHaveAttribute('aria-invalid', 'false');
    expect(element.closest(`.${styles.root}`)).toHaveAttribute(
      'data-error',
      'false',
    );
  });

  test('error wins over aria-invalid={false}', () => {
    render(<Input aria-label="Email" aria-invalid={false} error="Required" />);

    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  test('startAdornment={}', () => {
    render(<Input {...defaultProps} startAdornment={<span>Start</span>} />);

    expect(screen.queryByText('Start')).toBeInTheDocument();
  });

  test('endAdornment={}', () => {
    render(<Input {...defaultProps} endAdornment={<span>End</span>} />);

    expect(screen.queryByText('End')).toBeInTheDocument();
  });

  test('with useInputState()', async () => {
    const App = () => {
      const state = useInputState('hello');
      return <Input {...state} />;
    };

    render(<App />);

    const element = await screen.findByRole('textbox');
    await userEvent.type(element, ' world');

    expect(element).toHaveValue('hello world');
  });
});

test('SharedError story links both fields to the shared message', async () => {
  const user = userEvent.setup();
  render(<SharedError />);
  const from = screen.getByRole('textbox', { name: 'From' });
  const to = screen.getByRole('textbox', { name: 'To' });

  for (const field of [from, to]) {
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('"From" must be lower than "To"');
  }

  await user.clear(to);
  await user.type(to, '9000');

  for (const field of [from, to]) {
    expect(field).toHaveAttribute('aria-invalid', 'false');
    expect(field).not.toHaveAccessibleDescription();
  }
  expect(screen.queryByText(/must be lower/)).not.toBeInTheDocument();
});
