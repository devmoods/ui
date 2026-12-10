import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { onTestFinished, vi } from 'vitest';

import { Button, type ButtonProps } from './Button';

const defaultProps: ButtonProps = {};

test('<Button /> renders button and link markup', async () => {
  const buttonRender = render(<Button {...defaultProps}>Click me</Button>);

  await screen.findByRole('button');
  await screen.findByText('Click me');

  expect(buttonRender.container.firstChild).toMatchInlineSnapshot(`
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
  buttonRender.unmount();

  const linkRender = render(
    <Button as="a" {...defaultProps} href="/">
      Click me
    </Button>,
  );

  await screen.findByRole('link');
  await screen.findByText('Click me');

  expect(linkRender.container.firstChild).toMatchInlineSnapshot(`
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

test('<Button /> supports onClick, ref, custom color, and responsive size', async () => {
  const onClick = vi.fn();
  const ref = createRef<HTMLButtonElement>();

  const first = render(
    <Button {...defaultProps} ref={ref} onClick={onClick} color="#ff0000">
      Click me
    </Button>,
  );

  const button = screen.getByRole('button');
  expect(ref.current?.nodeName).toEqual('BUTTON');
  expect(button.style.getPropertyValue('--Button-color' as any)).toEqual(
    '#ff0000',
  );
  expect(button.style.getPropertyValue('--Button-hoverColor')).toEqual(
    '#ff1414',
  );

  await userEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
  first.unmount();

  render(<Button size={['l', 'm', 'm']}>Save</Button>);
  const responsive = screen.getByRole('button', { name: 'Save' });
  expect(responsive.style.getPropertyValue('--Button-height')).toBe(
    'var(--dmk-bp-0, var(--Button-height-l)) var(--dmk-bp-1, var(--Button-height-m)) var(--dmk-bp-2, var(--Button-height-m))',
  );
  expect(responsive.style.getPropertyValue('--Button-padding')).toBe(
    'var(--dmk-bp-0, var(--Button-padding-l)) var(--dmk-bp-1, var(--Button-padding-m)) var(--dmk-bp-2, var(--Button-padding-m))',
  );
  expect(responsive.className).not.toContain('size');
});

test('<Button /> disables native and custom-component buttons when disabled or pending', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const pendingRender = render(
    <Button isPending onClick={onClick}>
      Save
    </Button>,
  );
  const pendingButton = screen.getByRole('button');

  expect(pendingButton).toBeDisabled();
  expect(pendingButton).toHaveAttribute('data-state', 'pending');
  expect(pendingButton.querySelector('svg')).toBeInTheDocument();

  await user.click(pendingButton);
  expect(onClick).not.toHaveBeenCalled();
  pendingRender.unmount();

  function NativeButton(props: ComponentProps<'button'>) {
    return <button {...props} />;
  }

  for (const state of ['disabled', 'pending'] as const) {
    const customClick = vi.fn();
    const { unmount } = render(
      <>
        <input aria-label="Before" />
        {state === 'disabled' ? (
          <Button as={NativeButton} onClick={customClick} disabled>
            Save
          </Button>
        ) : (
          <Button as={NativeButton} onClick={customClick} isPending>
            Save
          </Button>
        )}
      </>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button, state).toBeDisabled();

    await user.click(button);
    await user.click(screen.getByLabelText('Before'));
    await user.tab();
    expect(button, state).not.toHaveFocus();
    expect(customClick, state).not.toHaveBeenCalled();
    unmount();
  }
});

test('a disabled or pending <Button as="a" /> can not be clicked and omits href in SSR (#178)', async () => {
  const disabledHtml = renderToString(
    <Button as="a" href="/next" disabled>
      Next
    </Button>,
  );
  expect(disabledHtml).not.toContain('href');
  expect(disabledHtml).toContain('role="link"');

  const enabledHtml = renderToString(
    <Button as="a" href="/next">
      Next
    </Button>,
  );
  expect(enabledHtml).toContain('href="/next"');
  expect(enabledHtml).not.toContain('aria-disabled');

  const user = userEvent.setup();
  for (const state of ['disabled', 'pending'] as const) {
    const onClick = vi.fn();
    const followed = vi.fn();
    // Written out, so the props are type-checked like in an app.
    const { unmount } = render(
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

    expect(link, state).toHaveAttribute('aria-disabled', 'true');
    expect(link, state).not.toHaveAttribute('disabled');
    // No href, so it can not be followed without JavaScript or from the
    // context menu. It can still get focus.
    expect(link, state).not.toHaveAttribute('href');

    await user.click(link);
    expect(onClick, state).not.toHaveBeenCalled();
    expect(followed, state).toHaveBeenCalledTimes(1);
    expect(followed, state).not.toHaveBeenCalledWith(true);

    await user.tab({ shift: true });
    await user.tab();
    expect(link, state).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick, state).not.toHaveBeenCalled();

    document.removeEventListener('click', listener);
    unmount();
  }
});

test('<Button /> renders startIcon, endIcon, icon-only accessible names, and icon={false}', () => {
  const withIcons = render(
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
  withIcons.unmount();

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    // Icon-only named by aria-label does not warn.
    const labeled = render(
      <Button icon={<svg data-testid="icon" />} aria-label="Delete" size="s" />,
    );
    const iconButton = screen.getByRole('button', { name: 'Delete' });
    expect(iconButton.className).toMatch(/iconOnly/);
    expect(iconButton).toContainElement(screen.getByTestId('icon'));
    expect(warn).not.toHaveBeenCalled();
    labeled.unmount();

    // Icon-only with children hides text visually while keeping accessible name.
    const withChildren = render(<Button icon={<svg />}>Delete</Button>);
    const childButton = screen.getByRole('button', { name: 'Delete' });
    expect(screen.getByText('Delete').className).toMatch(/visuallyHidden/);
    expect(childButton.className).toMatch(/iconOnly/);
    withChildren.unmount();

    // Icon-only without a name warns.
    const unnamed = render(<Button icon={<svg />} />);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/aria-label/));
    unnamed.unmount();
  } finally {
    warn.mockRestore();
  }

  // icon={false} turns off icon-only and shows visible text.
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
  const normal = screen.getByRole('button', { name: 'Edit' });
  expect(normal.className).not.toMatch(/iconOnly/);
  expect(screen.getByText('Edit').className).not.toMatch(/visuallyHidden/);
  expect(normal.querySelector('[aria-hidden="true"]')).toBeNull();
});
