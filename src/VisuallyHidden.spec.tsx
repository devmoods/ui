import { render, screen } from '@testing-library/react';

import { VisuallyHidden } from './VisuallyHidden';

test('<VisuallyHidden /> keeps the text for screen readers', () => {
  render(
    <VisuallyHidden as="span" className="custom">
      Hidden label
    </VisuallyHidden>,
  );

  const element = screen.getByText('Hidden label');

  expect(element.tagName).toBe('SPAN');
  expect(element).toHaveClass('custom');
});

test('<VisuallyHidden focusable /> can be shown on focus, for skip links', () => {
  render(
    <>
      <VisuallyHidden as="a" href="#main" focusable>
        Skip to content
      </VisuallyHidden>
      <VisuallyHidden as="span">Not focusable</VisuallyHidden>
    </>,
  );

  const link = screen.getByRole('link', { name: 'Skip to content' });
  const plain = screen.getByText('Not focusable');

  expect(link.className).toMatch(/focusable/);
  expect(plain.className).not.toMatch(/focusable/);
});
