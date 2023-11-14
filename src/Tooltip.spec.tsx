import { render } from '@testing-library/react';

import { Tooltip } from './Tooltip';

describe('<Tooltip />', () => {
  test('default', async () => {
    const { container } = render(
      <Tooltip trigger={<a href="/">Hello</a>}>Tooltip content</Tooltip>,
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
  });
});
