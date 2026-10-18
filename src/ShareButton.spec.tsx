import { act, fireEvent, render, screen } from '@testing-library/react';

import { ShareButton } from './ShareButton';

afterEach(() => {
  delete (navigator as any).share;
  delete (navigator as any).clipboard;
});

test('<ShareButton /> uses the native share dialog when there is one', async () => {
  const share = vi.fn().mockRejectedValueOnce(new Error('Cancelled'));
  (navigator as any).share = share;
  render(<ShareButton title="Page" url="https://example.com" />);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  });

  expect(share).toHaveBeenCalledWith({
    title: 'Page',
    url: 'https://example.com',
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('<ShareButton /> shows a dialog to copy the URL without native share', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  (navigator as any).clipboard = { writeText };
  render(<ShareButton title="Page" url="https://example.com" />);

  fireEvent.click(screen.getByRole('button', { name: 'Share' }));

  expect(await screen.findByText('Share Page')).toBeInTheDocument();
  const input = screen.getByDisplayValue('https://example.com');
  fireEvent.focus(input);

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy URL' }));
  });

  expect(writeText).toHaveBeenCalledWith('https://example.com');
  expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();
});
