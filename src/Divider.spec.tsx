import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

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

test('<Divider /> passes className, style, ref and other props to its root', () => {
  const ref = createRef<HTMLDivElement>();
  const { container } = render(
    <Divider
      ref={ref}
      horizontal
      className="custom"
      style={{ marginBlock: 8 }}
      id="or"
      data-testid="divider"
      aria-hidden
    />,
  );

  const root = container.firstElementChild as HTMLDivElement;

  expect(ref.current).toBe(root);
  expect(root).toHaveClass('custom');
  expect(root.className).not.toBe('custom');
  expect(root).toHaveStyle({ marginBlock: '8px' });
  expect(root).toHaveAttribute('id', 'or');
  expect(root).toHaveAttribute('data-testid', 'divider');
  expect(root).toHaveAttribute('aria-hidden', 'true');
});

test('<Divider /> renders title={0} as a sibling of the separator and ignores false/empty title', () => {
  const { container, rerender } = render(<Divider horizontal title={0} />);

  const title = screen.getByText('0');
  const separator = screen.getByRole('separator');

  expect(title.tagName).toBe('SPAN');
  // ARIA treats children of role="separator" as presentational, so the
  // title must stay outside the separator to remain readable.
  expect(separator).not.toContainElement(title);
  expect(screen.getAllByRole('separator')).toHaveLength(1);

  rerender(<Divider horizontal title={false} />);

  expect(container.querySelector('span')).toBeNull();

  rerender(<Divider horizontal title="" />);

  expect(container.querySelector('span')).toBeNull();
});
