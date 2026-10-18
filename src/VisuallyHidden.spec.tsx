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
