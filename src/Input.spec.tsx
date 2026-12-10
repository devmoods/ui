import styles from './Input.module.scss';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Input, useInputState, type InputProps } from './Input';
import { SharedError } from './Input.stories';

const defaultProps: InputProps = {};

describe('<Input />', () => {
  test('renders default input with inputClassName and names field and container with id', async () => {
    const { unmount } = render(
      <Input {...defaultProps} className="bar" inputClassName="foo" />,
    );

    const element = await screen.findByRole('textbox');
    expect(element).toMatchInlineSnapshot(`
      <input
        aria-describedby=""
        aria-invalid="false"
        class="_input_650993 foo"
        id="_r_0_"
      />
    `);
    unmount();

    const { container } = render(<Input label="Name" id="name" />);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'id',
      'name',
    );
    expect(container.firstChild).toHaveAttribute('id', 'name-container');
  });

  test('renders textarea for as="textarea" and multiline, forwarding textarea props and rejecting them on single-line', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Input {...defaultProps} as="textarea" />);
    expect(screen.getByRole('textbox').tagName).toEqual('TEXTAREA');
    unmount();

    for (const multiline of [true, false]) {
      const { unmount: unmountCase } = render(
        <Input {...defaultProps} multiline={multiline} />,
      );
      expect(
        (await screen.findByRole('textbox')).tagName,
        `multiline=${multiline}`,
      ).toEqual(multiline ? 'TEXTAREA' : 'INPUT');
      unmountCase();
    }

    const ref = createRef<HTMLTextAreaElement>();
    const onChange = vi.fn((e: React.ChangeEvent<HTMLTextAreaElement>) =>
      e.currentTarget.value.toUpperCase(),
    );
    const { unmount: unmountMultiline } = render(
      <Input
        label="Message"
        multiline
        rows={6}
        ref={ref}
        onChange={onChange}
      />,
    );
    const textarea = screen.getByRole('textbox', { name: 'Message' });
    expect(textarea).toHaveAttribute('rows', '6');
    expect(ref.current).toBe(textarea);
    await user.type(textarea, 'Hi');
    expect(onChange).toHaveBeenCalledTimes(2);
    unmountMultiline();

    // @ts-expect-error `rows` only works with `multiline`
    render(<Input label="Name" rows={6} />);
    expect(screen.getByRole('textbox')).toHaveProperty('tagName', 'INPUT');
  });

  test('applies and disables autoGrow rows styling on multiline inputs', () => {
    const { unmount } = render(
      <Input label="Message" multiline autoGrow rows={3} />,
    );
    const element = screen.getByRole('textbox', { name: 'Message' });
    expect(element).toHaveClass(styles.autoGrow);
    expect(element).toHaveStyle({ '--Input-rows': '3' });
    expect(element).not.toHaveAttribute('autoGrow');
    unmount();

    render(<Input label="Message" multiline autoGrow={false} rows={3} />);
    const fixed = screen.getByRole('textbox', { name: 'Message' });
    expect(fixed).not.toHaveClass(styles.autoGrow);
    expect(fixed).not.toHaveAttribute('style');
  });

  test('manages aria-invalid, data-error, and alert role across error and external aria-invalid', () => {
    for (const ariaInvalid of [true, 'true'] as const) {
      const { unmount } = render(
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
      expect(element, `aria-invalid=${String(ariaInvalid)}`).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(
        element,
        `aria-invalid=${String(ariaInvalid)}`,
      ).toHaveAccessibleDescription('Email is taken');
      // The field shows the error border too, like Select and Picker.
      expect(
        element.closest(`.${styles.root}`),
        `aria-invalid=${String(ariaInvalid)}`,
      ).toHaveAttribute('data-error', 'true');
      unmount();
    }

    const { unmount } = render(
      <Input aria-label="Email" aria-invalid="false" />,
    );
    const valid = screen.getByRole('textbox');
    expect(valid).toHaveAttribute('aria-invalid', 'false');
    expect(valid.closest(`.${styles.root}`)).toHaveAttribute(
      'data-error',
      'false',
    );
    unmount();

    render(<Input aria-label="Email" aria-invalid={false} error="Required" />);
    const input = screen.getByRole('textbox');
    const alert = screen.getByRole('alert');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(alert.id);
  });

  test('renders start and end adornments', () => {
    render(
      <Input
        {...defaultProps}
        startAdornment={<span>Start</span>}
        endAdornment={<span>End</span>}
      />,
    );

    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText('End')).toBeInTheDocument();
  });

  test('updates value with useInputState', async () => {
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
