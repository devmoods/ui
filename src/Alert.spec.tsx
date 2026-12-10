import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Alert, type AlertProps } from './Alert';

const defaultProps: AlertProps = {
  intent: 'none',
};

test('<Alert />', async () => {
  const { container } = render(
    <Alert {...defaultProps} title="Alert">
      Hello World
    </Alert>,
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      class="_alert_d237c6 _none_d237c6"
    >
      <div
        class="_title_d237c6"
      >
        <svg
          fill="currentColor"
          height="1em"
          stroke="currentColor"
          stroke-width="0"
          viewBox="0 0 512 512"
          width="1em"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M256 48C141.1 48 48 141.1 48 256s93.1 208 208 208 208-93.1 208-208S370.9 48 256 48zm19 304h-38.2V207.9H275V352zm-19.1-159.8c-11.3 0-20.5-8.6-20.5-20s9.3-19.9 20.5-19.9c11.4 0 20.7 8.5 20.7 19.9s-9.3 20-20.7 20z"
          />
        </svg>
        Alert
      </div>
      <div
        class="_content_d237c6"
      >
        Hello World
      </div>
    </div>
  `);
});

test('<Alert onClose />', async () => {
  const onClose = vi.fn();
  render(<Alert {...defaultProps} onClose={onClose} />);

  await userEvent.click(screen.getByLabelText('Close'));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test.each([
  ['error', 'alert'],
  ['warning', 'alert'],
  ['success', 'status'],
  ['info', 'status'],
] as const)('<Alert intent="%s" /> is announced as %s', (intent, role) => {
  render(<Alert intent={intent} title="Heads up" />);
  expect(screen.getByRole(role)).toHaveTextContent('Heads up');
});

test('<Alert intent="none" /> is not a live region', () => {
  const { container } = render(<Alert title="Note" />);
  expect(container.firstChild).not.toHaveAttribute('role');
});

test('<Alert role /> lets the caller pick the role', () => {
  const { container } = render(
    <Alert intent="error" role="none" title="Inline error" />,
  );
  expect(container.firstChild).toHaveAttribute('role', 'none');
});

test('<Alert onClose /> makes room for the close button', () => {
  const { container, rerender } = render(<Alert title="Saved" />);
  expect((container.firstChild as HTMLElement).className).not.toMatch(
    /dismissible/,
  );

  rerender(<Alert title="Saved" onClose={() => {}} />);
  expect((container.firstChild as HTMLElement).className).toMatch(
    /dismissible/,
  );
});

test.each([
  ['null', null],
  ['false', false],
  ['undefined', undefined],
  ['an empty string', ''],
])('<Alert /> has no content box when children is %s', (_, children) => {
  const { container } = render(<Alert title="Saved">{children}</Alert>);
  expect(container.firstChild!.childNodes).toHaveLength(1);
});

test('<Alert /> shows 0 as content', () => {
  const { container } = render(<Alert title="Errors">{0}</Alert>);
  expect(container.firstChild!.childNodes).toHaveLength(2);
  expect(container.firstChild!.lastChild).toHaveTextContent('0');
});
