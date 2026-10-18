import { render, screen } from '@testing-library/react';

import { ListGroup, ListGroupItem } from './ListGroup';

test('<ListGroup /> renders a list with items', () => {
  render(
    <ListGroup className="custom" style={{ color: 'red' }}>
      <ListGroupItem className="item">One</ListGroupItem>
      <ListGroupItem>Two</ListGroupItem>
    </ListGroup>,
  );

  const list = screen.getByRole('list');
  expect(list).toHaveClass('custom');
  expect(list.style.color).toBe('red');
  expect(list.style.getPropertyValue('--list-group-padding')).toBe(
    'var(--spacing-s)',
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText('One')).toHaveClass('item');
});

test('<ListGroup flush padding /> sets flush and padding', () => {
  render(<ListGroup flush padding="l" />);

  const list = screen.getByRole('list');
  expect(list).toHaveAttribute('data-flush', 'true');
  expect(list.style.getPropertyValue('--list-group-padding')).toBe(
    'var(--spacing-l)',
  );
});
