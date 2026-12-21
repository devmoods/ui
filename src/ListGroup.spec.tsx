import { render, screen } from '@testing-library/react';

import { Card } from './Card';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';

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

test('<ListGroup padding /> takes a responsive value', () => {
  render(<ListGroup padding={['xs', 'm', 'm']} />);

  expect(
    screen.getByRole('list').style.getPropertyValue('--list-group-padding'),
  ).toBe(
    'var(--dmk-bp-0, var(--spacing-xs)) var(--dmk-bp-1, var(--spacing-m)) var(--dmk-bp-2, var(--spacing-m))',
  );
});

test('<ListGroupItem /> lays out start, title, description and end', () => {
  render(
    <ListGroup>
      <ListGroupItem
        start={<span>icon</span>}
        title="Kari"
        description="kari@example.com"
        end={<button>More</button>}
      >
        Extra
      </ListGroupItem>
    </ListGroup>,
  );

  const item = screen.getByRole('listitem');

  expect(item).toHaveTextContent('iconKarikari@example.comExtraMore');
  expect(item.children).toHaveLength(3);
  expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
});

test('<ListGroupItem /> with only a title has no start or end', () => {
  render(
    <ListGroup>
      <ListGroupItem title="Kari" className="item" />
    </ListGroup>,
  );

  const item = screen.getByRole('listitem');

  expect(item).toHaveClass('item');
  expect(item.children).toHaveLength(1);
  expect(item).toHaveTextContent('Kari');
});

test('<Card /> and <Panel /> let a flush <ListGroup /> reach their edges', () => {
  render(
    <>
      <Card title="Card">
        <ListGroup flush aria-label="In card" />
      </Card>
      <Panel padding="l">
        <ListGroup flush aria-label="In panel" />
      </Panel>
    </>,
  );

  for (const name of ['In card', 'In panel']) {
    const parent = screen.getByRole('list', { name }).parentElement!;

    expect(parent).toHaveAttribute('data-list-group-bleed');
  }
});

test('<Panel /> without a title puts the list first, so it reaches the top', () => {
  render(
    <Panel>
      <ListGroup flush />
    </Panel>,
  );

  expect(screen.getByRole('list').previousElementSibling).toBeNull();
});
