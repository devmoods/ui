import { render } from '@testing-library/react';

import { Stack } from './Layout';

test('<Stack marginY /> sets the top and bottom margin', () => {
  const { container } = render(<Stack marginY="m">Content</Stack>);
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginTop).not.toBe('');
  expect(stack.style.marginTop).toBe(stack.style.marginBottom);
  expect(stack.style.marginLeft).toBe('');
});

test('<Stack marginTop /> wins over marginY', () => {
  const { container } = render(
    <Stack marginY="m" marginTop="xl">
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginTop).not.toBe(stack.style.marginBottom);
});
