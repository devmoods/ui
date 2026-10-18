import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { ClientOnly } from './ClientOnly';

test('<ClientOnly /> shows the children in the browser', () => {
  render(<ClientOnly fallback="Loading">Content</ClientOnly>);

  expect(screen.getByText('Content')).toBeInTheDocument();
});

test('<ClientOnly /> shows the fallback on the server', () => {
  expect(
    renderToString(<ClientOnly fallback="Loading">Content</ClientOnly>),
  ).toBe('Loading');
  expect(renderToString(<ClientOnly>Content</ClientOnly>)).toBe('');
});
