import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';

import { Button, type ButtonProps } from './Button';

const defaultProps: ButtonProps = {};

test('<Button />', async () => {
  const { container } = render(<Button {...defaultProps}>Click me</Button>);

  await screen.findByRole('button');
  await screen.findByText('Click me');

  expect(container.firstChild).toMatchInlineSnapshot(`
    <button
      class=""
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
    </Button>
  );

  await screen.findByRole('link');
  await screen.findByText('Click me');

  expect(container.firstChild).toMatchInlineSnapshot(`
    <a
      class=""
      href="/"
    >
      Click me
    </a>
  `);
});

test('<Button /> onClick', async () => {
  const onClick = jest.fn();

  render(
    <Button {...defaultProps} onClick={onClick}>
      Click me
    </Button>
  );

  await userEvent.click(screen.getByRole('button'));

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<Button /> ref', () => {
  const ref = React.createRef<HTMLButtonElement>();

  render(
    <Button {...defaultProps} ref={ref}>
      Click me
    </Button>
  );

  expect(ref.current?.nodeName).toEqual('BUTTON');
});
