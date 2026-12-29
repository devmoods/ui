import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { ShareButton } from './ShareButton';

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
});

test('<ShareButton /> uses the native share dialog when there is one', async () => {
  const user = userEvent.setup();
  const share = vi.fn().mockRejectedValueOnce(new Error('Cancelled'));
  Object.assign(navigator, { share });
  render(<ShareButton title="Page" url="https://example.com" />);

  await user.click(screen.getByRole('button', { name: 'Share' }));

  expect(share).toHaveBeenCalledWith({
    title: 'Page',
    url: 'https://example.com',
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('<ShareButton /> shows a dialog to copy the URL without native share', async () => {
  const user = userEvent.setup();
  // userEvent.setup() puts its own clipboard on navigator.
  const writeText = vi.spyOn(navigator.clipboard, 'writeText');
  render(<ShareButton title="Page" url="https://example.com" />);

  await user.click(screen.getByRole('button', { name: 'Share' }));

  expect(await screen.findByText('Share Page')).toBeInTheDocument();

  const input = screen.getByRole('textbox', { name: 'Link' });

  expect(input).toHaveValue('https://example.com');

  await user.click(input);

  await user.click(screen.getByRole('button', { name: 'Copy URL' }));

  expect(writeText).toHaveBeenCalledWith('https://example.com');
  expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();
});

test('<ShareButton /> does not submit a form around it when copying', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((e) => e.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <ShareButton title="Page" url="https://example.com" />
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Share' }));
  await user.click(await screen.findByRole('button', { name: 'Copy URL' }));

  expect(onSubmit).not.toHaveBeenCalled();
});

test('<ShareButton /> renders on the server, where there is no navigator', () => {
  vi.stubGlobal('navigator', undefined);
  try {
    expect(
      renderToString(<ShareButton title="Page" url="https://example.com" />),
    ).toContain('aria-label="Share"');
  } finally {
    vi.unstubAllGlobals();
  }
});

test('<ShareButton /> forwards ref, className, style, aria-label and onClick', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLButtonElement>();
  const onClick = vi.fn((e) => e.preventDefault());

  render(
    <ShareButton
      ref={ref}
      title="Recipe"
      url="https://example.com/recipe"
      className="custom"
      style={{ marginTop: 8 }}
      aria-label="Share recipe"
      onClick={onClick}
    />,
  );

  const button = screen.getByRole('button', { name: 'Share recipe' });

  expect(ref.current).toBe(button);
  expect(button).toHaveClass('custom');
  expect(button).toHaveStyle({ marginTop: '8px' });

  await user.click(button);

  expect(onClick).toHaveBeenCalledTimes(1);
  // defaultPrevented stops opening the share dialog
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('<ShareButton /> keeps its Modal mounted and returns focus to the button on close', async () => {
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  const rects = vi
    .spyOn(Element.prototype, 'getClientRects')
    .mockReturnValue([{}] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
  onTestFinished(() => {
    rects.mockRestore();
  });
  const user = userEvent.setup();
  render(<ShareButton title="Page" url="https://example.com" />);
  const button = screen.getByRole('button', { name: 'Share' });

  // Keeping the modal mounted lets Ariakit track the trigger click (needed in
  // Safari where clicking a button does not focus it) and restore focus.
  expect(document.querySelector('[data-dialog]')).toBeInTheDocument();

  await user.click(button);

  expect(await screen.findByRole('dialog')).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(button).toHaveFocus());
});

test('<ShareButton /> hides its icon from screen readers', () => {
  render(<ShareButton title="Page" url="https://example.com" />);
  const button = screen.getByRole('button', { name: 'Share' });

  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
});
