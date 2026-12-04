import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';

import { ShareButton } from './ShareButton';

afterEach(() => {
  delete (navigator as any).share;
  delete (navigator as any).clipboard;
});

test('<ShareButton /> uses the native share dialog when there is one', async () => {
  const user = userEvent.setup();
  const share = vi.fn().mockRejectedValueOnce(new Error('Cancelled'));
  (navigator as any).share = share;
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
