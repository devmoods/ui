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

test('<EmptyState /> takes as, size and className', () => {
  const { container } = render(
    <EmptyState as="section" title="Empty" size="s" className="c" />,
  );
  const root = container.firstChild as HTMLElement;

  expect(root.tagName).toBe('SECTION');
  expect(root).toHaveClass('c');
  expect(root).toHaveAttribute('data-size', 's');
  expect(root.children).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Empty');
});

test('<EmptyState titleAs /> sets the heading level, so heading order stays right', () => {
  render(
    <section>
      <h3>Orders</h3>
      <EmptyState titleAs="h4" title="No orders yet" />
    </section>,
  );

  expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(
    'No orders yet',
  );
  expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
});

test('<EmptyState titleAs="p" /> shows the title without a heading', () => {
  render(<EmptyState titleAs="p" title="Nothing here" />);

  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.getByText('Nothing here').tagName).toBe('P');
});

test('<EmptyState /> keeps text in children together, so it flows as one paragraph', () => {
  render(
    <EmptyState title="No orders">
      Last order <time>2 days</time> ago
    </EmptyState>,
  );

  const text = screen.getByText('2 days').parentElement!;

  expect(text).toHaveTextContent(/^Last order 2 days ago$/);
  expect(text).not.toContainElement(screen.getByRole('heading'));
});

const noText = '';

test.each([
  ['the children', noText],
  ['a Fragment', <>{noText}</>],
])('<EmptyState /> renders nothing for an empty string in %s', (_, empty) => {
  const { container } = render(
    <EmptyState title="No orders">{empty}</EmptyState>,
  );

  expect([...container.firstElementChild!.children]).toEqual([
    screen.getByRole('heading'),
  ]);
});

test('<EmptyState /> shows a 0 in the children', () => {
  render(<EmptyState title="No orders">{0}</EmptyState>);

  expect(screen.getByText('0')).toBeInTheDocument();
});
