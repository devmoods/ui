import { render } from '@testing-library/react';

import { ViewSource } from './ViewSource';

test('<ViewSource />', () => {
  const { container } = render(
    <ViewSource>
      <button type="button">Save</button>
    </ViewSource>,
  );

  expect(container.querySelector('pre')).toHaveTextContent(
    '<button type="button"> Save </button>',
  );
  expect(container.querySelector('pre .token.attr-name')).toHaveTextContent(
    'type',
  );
  expect(container.querySelector('button')).toBeInTheDocument();
});
