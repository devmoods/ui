import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Tooltip } from './Tooltip';

describe('<Tooltip />', () => {
  test('default', async () => {
    const { container } = render(
      <Tooltip title="Tooltip content">
        <a href="/">Hello</a>
      </Tooltip>,
    );

    expect(container.firstChild).toMatchInlineSnapshot(`
      <a
        href="/"
      >
        Hello
      </a>
    `);

    const element = screen.queryByText('Tooltip content');
    expect(element).toBeNull();

    await userEvent.hover(screen.getByRole('link'));
    await waitFor(() =>
      expect(screen.queryByText('Tooltip content')).toBeVisible(),
    );
  });
});
