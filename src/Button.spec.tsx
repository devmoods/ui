import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { onTestFinished, vi } from 'vitest';

import { Button, type ButtonProps } from './Button';

const defaultProps: ButtonProps = {};

test('<Button />', async () => {
  const { container } = render(<Button {...defaultProps}>Click me</Button>);

  await screen.findByRole('button');
  await screen.findByText('Click me');

  expect(container.firstChild).toMatchInlineSnapshot(`
    <button
      class="_root_6ac91b _contained_6ac91b _intent-none_6ac91b _size-m_6ac91b"
      data-state="initial"
      type="button"
    >
      <span
        class="_content_6ac91b"
      >
        Click me
      </span>
    </button>
  `);
});

test('<Button /> with as', async () => {
  const { container } = render(
    <Button as="a" {...defaultProps} href="/">
      Click me
    </Button>,
  );

  await screen.findByRole('link');
  await screen.findByText('Click me');

  expect(container.firstChild).toMatchInlineSnapshot(`
    <a
      class="_root_6ac91b _contained_6ac91b _intent-none_6ac91b _size-m_6ac91b"
      data-state="initial"
      href="/"
    >
      <span
        class="_content_6ac91b"
      >
        Click me
      </span>
    </a>
  `);
});

test('<Button /> onClick', async () => {
  const onClick = vi.fn();

  render(
    <Button {...defaultProps} onClick={onClick}>
      Click me
    </Button>,
  );

  await userEvent.click(screen.getByRole('button'));

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<Button /> ref', () => {
  const ref = createRef<HTMLButtonElement>();

  render(
    <Button {...defaultProps} ref={ref}>
      Click me
    </Button>,
  );

  expect(ref.current?.nodeName).toEqual('BUTTON');
});

test('<Button /> color', () => {
  render(<Button color="#ff0000" />);

  const element = screen.getByRole('button');
  expect(element.style.getPropertyValue('--Button-color' as any)).toEqual(
    '#ff0000',
  );
  expect(element.style.getPropertyValue('--Button-hoverColor')).toEqual(
    '#ff1414',
  );
});

test('<Button isPending /> shows a spinner and can not be clicked', async () => {
  const onClick = vi.fn();
  render(
    <Button isPending onClick={onClick}>
      Save
    </Button>,
  );
  const button = screen.getByRole('button');

  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).toHaveAttribute('data-state', 'pending');
  expect(button.querySelector('svg')).toBeInTheDocument();

  await userEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
});

// A disabled button loses focus, and focus falls to the body. A pending one
// keeps it, so a keyboard user stays where they were.
test('<Button isPending /> keeps focus, and keys do not press it', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const { rerender } = render(<Button onClick={onClick}>Save</Button>);
  const button = screen.getByRole('button', { name: 'Save' });
  await user.tab();
  expect(button).toHaveFocus();

  rerender(
    <Button onClick={onClick} isPending>
      Save
    </Button>,
  );
  expect(button).toHaveFocus();
  expect(button).not.toHaveAttribute('disabled');

  await user.keyboard('{Enter} ');
  expect(onClick).not.toHaveBeenCalled();

  rerender(<Button onClick={onClick}>Save</Button>);
  expect(button).not.toHaveAttribute('aria-disabled');
  await user.keyboard('{Enter}');
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('a pending submit <Button /> does not submit the form again', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((e: { preventDefault: () => void }) =>
    e.preventDefault(),
  );
  render(
    <form aria-label="Order" onSubmit={onSubmit}>
      <input aria-label="Name" />
      <Button type="submit" isPending>
        Send
      </Button>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Send' }));
  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ann{Enter}');
  expect(onSubmit).not.toHaveBeenCalled();
});

test.each(['disabled', 'pending'])(
  'a %s <Button as="a" /> can not be clicked (#178)',
  async (state) => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const followed = vi.fn();
    // Written out, so the props are type-checked like in an app.
    render(
      state === 'disabled' ? (
        <Button as="a" href="/next" onClick={onClick} disabled>
          Next
        </Button>
      ) : (
        <Button as="a" href="/next" onClick={onClick} isPending>
          Next
        </Button>
      ),
    );
    const link = screen.getByRole('link', { name: 'Next' });
    const listener = (event: Event) => followed(!event.defaultPrevented);
    document.addEventListener('click', listener);
    onTestFinished(() => document.removeEventListener('click', listener));

    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('disabled');
    // No href, so it can not be followed without JavaScript or from the
    // context menu. It can still get focus.
    expect(link).not.toHaveAttribute('href');

    await user.click(link);
    expect(onClick).not.toHaveBeenCalled();
    expect(followed).not.toHaveBeenCalled();

    await user.tab({ shift: true });
    await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).not.toHaveBeenCalled();
  },
);

test('a disabled <Button as="a" /> has no href in the server HTML', () => {
  const disabled = renderToString(
    <Button as="a" href="/next" disabled>
      Next
    </Button>,
  );
  expect(disabled).not.toContain('href');
  expect(disabled).toContain('role="link"');

  const enabled = renderToString(
    <Button as="a" href="/next">
      Next
    </Button>,
  );
  expect(enabled).toContain('href="/next"');
  expect(enabled).not.toContain('aria-disabled');
});

test('a disabled <Button as /> component that renders a button gets disabled', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  function NativeButton(props: ComponentProps<'button'>) {
    return <button {...props} />;
  }
  render(
    <>
      <input aria-label="Before" />
      <Button as={NativeButton} onClick={onClick} disabled>
        Save
      </Button>
    </>,
  );
  const button = screen.getByRole('button', { name: 'Save' });
  expect(button).toBeDisabled();

  await user.click(button);
  await user.click(screen.getByLabelText('Before'));
  await user.tab();
  expect(button).not.toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
});

test('a pending <Button as /> component keeps focus and can not be pressed', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  function NativeButton(props: ComponentProps<'button'>) {
    return <button {...props} />;
  }
  render(
    <Button as={NativeButton} onClick={onClick} isPending>
      Save
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Save' });
  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).toBeEnabled();

  await user.click(button);
  await user.keyboard('{Enter} ');
  expect(button).toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
});

test('<Button size /> takes a responsive value', () => {
  render(<Button size={['l', 'm', 'm']}>Save</Button>);
  const button = screen.getByRole('button', { name: 'Save' });

  expect(button.style.getPropertyValue('--Button-height')).toBe(
    'var(--dmk-bp-0, var(--Button-height-l)) var(--dmk-bp-1, var(--Button-height-m)) var(--dmk-bp-2, var(--Button-height-m))',
  );
  expect(button.style.getPropertyValue('--Button-padding')).toBe(
    'var(--dmk-bp-0, var(--Button-padding-l)) var(--dmk-bp-1, var(--Button-padding-m)) var(--dmk-bp-2, var(--Button-padding-m))',
  );
  expect(button.className).not.toContain('size');
});

test('<Button startIcon endIcon /> puts icons around the text, hidden from screen readers', () => {
  render(
    <Button
      startIcon={<svg data-testid="start" />}
      endIcon={<svg data-testid="end" />}
    >
      Next
    </Button>,
  );

  const button = screen.getByRole('button', { name: 'Next' });
  const content = button.firstElementChild!;
  expect(content.firstElementChild).toContainElement(
    screen.getByTestId('start'),
  );
  expect(content.lastElementChild).toContainElement(screen.getByTestId('end'));
  expect(screen.getByTestId('start').parentElement).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});

test('<Button icon /> is a square button named by aria-label', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <Button icon={<svg data-testid="icon" />} aria-label="Delete" size="s" />,
  );

  const button = screen.getByRole('button', { name: 'Delete' });
  expect(button.className).toMatch(/iconOnly/);
  expect(button).toContainElement(screen.getByTestId('icon'));
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test('<Button icon>Delete</Button> reads the children but does not show them', () => {
  render(<Button icon={<svg />}>Delete</Button>);

  const button = screen.getByRole('button', { name: 'Delete' });
  expect(screen.getByText('Delete').className).toMatch(/visuallyHidden/);
  expect(button.className).toMatch(/iconOnly/);
});

test('<Button icon /> without a name warns', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<Button icon={<svg />} />);
  expect(warn).toHaveBeenCalledWith(expect.stringMatching(/aria-label/));
  warn.mockRestore();
});

test('<Button icon={false} /> is a normal button with visible text', () => {
  const { rerender } = render(
    <Button icon={<svg />} startIcon={<svg />}>
      Edit
    </Button>,
  );
  expect(screen.getByRole('button').className).toMatch(/iconOnly/);

  rerender(
    <Button icon={false} startIcon={false} endIcon={false}>
      Edit
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Edit' });
  expect(button.className).not.toMatch(/iconOnly/);
  expect(screen.getByText('Edit').className).not.toMatch(/visuallyHidden/);
  expect(button.querySelector('[aria-hidden="true"]')).toBeNull();
});

test('disabled <Button as="a"> does not bubble click events to ancestors', async () => {
  const user = userEvent.setup();
  const onParentClick = vi.fn();
  const onClick = vi.fn();

  render(
    <div role="presentation" onClick={onParentClick}>
      <Button as="a" href="/docs" disabled onClick={onClick}>
        Docs
      </Button>
    </div>,
  );

  await user.click(screen.getByRole('link', { name: 'Docs' }));
  expect(onClick).not.toHaveBeenCalled();
  expect(onParentClick).not.toHaveBeenCalled();
});
