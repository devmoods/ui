import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CopyableCode } from './CopyableCode';

test('a late rejection leaves the newer copy confirmation without an alert', async () => {
  const user = userEvent.setup();
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  vi.spyOn(navigator.clipboard, 'writeText').mockReturnValueOnce(pending);
  render(<CopyableCode code="one" title="Example" />);
  const button = screen.getByRole('button', { name: 'Copy code' });

  await user.click(button);
  await user.click(button);
  await act(async () => reject(new Error('Denied')));

  expect(button).toHaveAccessibleName('Copied');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a failed copy only shows an alert for the code that failed', async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(
    new Error('Denied'),
  );
  const { rerender } = render(<CopyableCode code="one" title="Example" />);

  await user.click(screen.getByRole('button', { name: 'Copy code' }));

  expect(await screen.findByRole('alert')).toBeVisible();

  rerender(<CopyableCode code="two" title="Example" />);

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
