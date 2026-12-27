// Where they are, and that they go away while the user types, is checked in
// a browser (e2e/next/tests/floating.spec.ts), as jsdom has no layout.
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { FloatingBar } from './FloatingBar';
import { FloatingButton } from './FloatingButton';

const placeOf = (element: HTMLElement) => element.parentElement!.parentElement!;

const paddingOf = (element: HTMLElement) =>
  placeOf(element).style.getPropertyValue('--FloatingPlace-padding');

test('FloatingBar gives its props to the bar', () => {
  const ref = createRef<HTMLElement>();
  render(
    <FloatingBar
      as="nav"
      aria-label="Notes"
      ref={ref}
      className="mine"
      style={{ gap: 4 }}
    >
      14 notes
    </FloatingBar>,
  );
  const bar = screen.getByRole('navigation', { name: 'Notes' });

  expect(ref.current).toBe(bar);
  expect(bar).toHaveClass('mine');
  expect(bar).toHaveStyle({ gap: '4px' });
  expect(bar).toHaveTextContent('14 notes');
});

test('FloatingButton is a button with a name, also as a link', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const ref = createRef<HTMLButtonElement>();
  render(
    <>
      <FloatingButton
        icon={<svg />}
        aria-label="New note"
        ref={ref}
        className="mine"
        onClick={onClick}
      />
      <FloatingButton as="a" href="/new" icon={<svg />} aria-label="Open" />
    </>,
  );
  const button = screen.getByRole('button', { name: 'New note' });

  await user.click(button);

  expect(onClick).toHaveBeenCalledOnce();
  expect(ref.current).toBe(button);
  expect(button).toHaveClass('mine');
  expect(button).toHaveAttribute('type', 'button');
  expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute(
    'href',
    '/new',
  );
});

test('a pending FloatingButton can not be pressed', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(
    <FloatingButton
      icon={<svg />}
      aria-label="New note"
      isPending
      onClick={onClick}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'New note' }));

  expect(onClick).not.toHaveBeenCalled();
});

test('knows the padding of the page, also when it changes', () => {
  const { rerender, unmount } = render(
    <main style={{ paddingBottom: 24 }}>
      <FloatingBar>14 notes</FloatingBar>
    </main>,
  );
  const bar = screen.getByText('14 notes');

  expect(paddingOf(bar)).toBe('24px');

  rerender(
    <main style={{ paddingBottom: 50 }}>
      <FloatingBar>14 notes</FloatingBar>
    </main>,
  );
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });

  expect(paddingOf(bar)).toBe('50px');

  const removed = vi.spyOn(window, 'removeEventListener');
  unmount();

  expect(removed).toHaveBeenCalledWith('resize', expect.any(Function));

  removed.mockRestore();
});

test('works right in a shadow root, which has no padding', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });

  const { unmount } = render(<FloatingBar>14 notes</FloatingBar>, {
    container: root as unknown as HTMLElement,
  });

  expect(root.textContent).toBe('14 notes');

  unmount();
  host.remove();
});

test('works in the tests of an app, where jsdom has no ResizeObserver', () => {
  vi.stubGlobal('ResizeObserver', undefined);

  try {
    render(<FloatingBar>14 notes</FloatingBar>);

    expect(screen.getByText('14 notes')).toBeInTheDocument();
  } finally {
    vi.unstubAllGlobals();
  }
});

test('in a list that scrolls itself, the toolbar of the page does not lift it', () => {
  const list = (overflow: string) => (
    <div style={{ overflow }}>
      <FloatingBar data-testid="bar">14 notes</FloatingBar>
    </div>
  );
  const toolbarOf = () =>
    placeOf(screen.getByTestId('bar')).style.getPropertyValue(
      '--FloatingPlace-toolbar',
    );
  const { unmount } = render(list('auto'));

  expect(toolbarOf()).toBe('0px');

  unmount();
  render(list('visible'));

  // The height of the toolbar, from the CSS.
  expect(toolbarOf()).toBe('');
});
