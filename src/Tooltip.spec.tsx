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
        aria-describedby=":r0:"
        class="_link_a72ce4"
        href="/"
      >
        Hello
      </a>
    `);

    const element = await screen.findByText('Tooltip content');
    expect(element).not.toBeVisible();

    await userEvent.hover(screen.getByRole('link'));
    await waitFor(() => expect(element).toBeVisible());
  });
});
