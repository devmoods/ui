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
          aria-hidden="true"
          class="_icon_d237c6"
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
        <span
          class="_titleText_d237c6"
        >
          Alert
        </span>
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

test('<Alert /> keeps a title with text and elements together, apart from the icon', () => {
  render(
    <Alert
      intent="error"
      title={
        <>
          Payment for <strong>Order 42</strong> failed{' '}
          <svg data-testid="own-icon" />
        </>
      }
    />,
  );

  // One element holds the whole title, so it flows as text next to the
  // icon. In the flex row, each piece would lose the spaces at its edges.
  const text = screen.getByText('Order 42').parentElement!;

  expect(text.tagName).toBe('SPAN');
  expect(text).toHaveTextContent('Payment for Order 42 failed');
  expect(screen.getByTestId('own-icon').parentElement).toBe(text);
  expect(text.parentElement!.querySelectorAll(':scope > svg')).toHaveLength(1);
});

test('<Alert /> without a title puts the text next to the icon', () => {
  const { container, rerender } = render(
    <Alert intent="error">Could not save</Alert>,
  );

  expect((container.firstChild as HTMLElement).className).toMatch(/noTitle/);

  rerender(
    <Alert intent="error" title="Error">
      Could not save
    </Alert>,
  );

  expect((container.firstChild as HTMLElement).className).not.toMatch(
    /noTitle/,
  );
});

test('<Alert /> hides its icons from screen readers', () => {
  const { container } = render(
    <Alert {...defaultProps} title="Saved" onClose={() => {}} />,
  );
  const icons = container.querySelectorAll('svg');

  expect(icons).toHaveLength(2);

  for (const icon of icons) {
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  }
});
