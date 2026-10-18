import { render, screen } from '@testing-library/react';

import { Divider } from './Divider';

test('<Divider /> is vertical without a title by default', () => {
  const { container } = render(<Divider />);

  expect(screen.getByRole('separator')).toHaveAttribute(
    'aria-orientation',
    'vertical',
  );
  expect(container.querySelector('span')).toBeNull();
});

test('<Divider horizontal title color /> shows the title', () => {
  render(<Divider horizontal title="Or" color="red" />);

  const divider = screen.getByRole('separator');
  expect(divider).toHaveAttribute('aria-orientation', 'horizontal');
  expect(divider.style.getPropertyValue('--divider-color')).toBe('red');
  expect(screen.getByText('Or')).toBeInTheDocument();
});
