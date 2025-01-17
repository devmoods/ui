import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';
import { vi } from 'vitest';

import { Button, type ButtonProps } from './Button';

const defaultProps: ButtonProps = {};

test('<Button />', async () => {
  const { container } = render(<Button {...defaultProps}>Click me</Button>);

  await screen.findByRole('button');
  await screen.findByText('Click me');

  expect(container.firstChild).toMatchInlineSnapshot(`
    <button
      class="_root_51c5d9 _contained_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
      data-state="initial"
      type="button"
    >
      Click me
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
      class="_root_51c5d9 _contained_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
      data-state="initial"
      href="/"
    >
      Click me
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
