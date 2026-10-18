import { render, screen } from '@testing-library/react';

import { EmptyState } from './EmptyState';

test('<EmptyState /> shows icon, title, description and actions', () => {
  const { container } = render(
    <EmptyState
      icon={<svg data-testid="icon" />}
      title="No orders yet"
      description="Orders show up here."
      actions={<button>Share</button>}
    >
      Extra
    </EmptyState>,
  );

  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
    'No orders yet',
  );
  expect(screen.getByTestId('icon').parentElement).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  expect(screen.getByText('Orders show up here.')).toBeInTheDocument();
  expect(screen.getByText('Extra')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
  expect(container.firstChild).toHaveAttribute('data-size', 'm');
});

test('<EmptyState /> takes as, titleAs, size and className', () => {
  const { container } = render(
    <EmptyState
      as="section"
      titleAs="h3"
      title="Empty"
      size="s"
      className="c"
    />,
  );
  const root = container.firstChild as HTMLElement;

  expect(root.tagName).toBe('SECTION');
  expect(root).toHaveClass('c');
  expect(root).toHaveAttribute('data-size', 's');
  expect(root.children).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Empty');
});
