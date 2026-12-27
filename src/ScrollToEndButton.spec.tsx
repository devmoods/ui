// That it can not be reached while it is hidden is checked in a browser
// (e2e/next/tests/message-input.spec.ts).
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { ScrollToEndButton } from './ScrollToEndButton';

test('is a button with a text in the language of the app', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const ref = createRef<HTMLButtonElement>();
  const { rerender } = render(
    <ScrollToEndButton
      isVisible
      ref={ref}
      className="mine"
      onClick={onClick}
    />,
  );
  const button = screen.getByRole('button', { name: 'Latest' });

  await user.click(button);

  expect(onClick).toHaveBeenCalledOnce();
  expect(ref.current).toBe(button);
  expect(button).toHaveClass('mine');
  expect(button).toHaveAttribute('type', 'button');

  rerender(
    <LocaleProvider locale="nb">
      <ScrollToEndButton isVisible />
    </LocaleProvider>,
  );

  expect(screen.getByRole('button', { name: 'Nyeste' })).toBeVisible();
});
