import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { FormDebugger, type FormDebuggerProps } from '../FormDebugger';

const defaultProps: FormDebuggerProps = {
  data: { tab1: { name: 'hello' }, tab2: { test: '123' } },
};

test('<FormDebugger />', () => {
  const { container } = render(<FormDebugger {...defaultProps} />);

  expect(container.querySelector('pre')?.innerHTML).toEqual(
    JSON.stringify({ name: 'hello' }, null, 2),
  );
});

test('<FormDebugger /> tabs', async () => {
  const { container } = render(<FormDebugger {...defaultProps} />);

  await userEvent.click(screen.getByText('tab2'));

  expect(container.querySelector('pre')?.innerHTML).toEqual(
    JSON.stringify({ test: '123' }, null, 2),
  );
});

test('<FormDebugger /> tabs', async () => {
  const { container } = render(
    <FormDebugger {...defaultProps} renderTab={() => <pre>Test</pre>} />,
  );

  await userEvent.click(screen.getByText('tab2'));

  expect(container.querySelector('pre')?.innerHTML).toEqual('Test');
});
