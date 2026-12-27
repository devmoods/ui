import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';

import { Card } from './Card';
import { Playground } from './Card.stories';
import { LinkOverlay } from './LinkOverlay';

test('<Card titleAs /> sets the level of the title', () => {
  const { rerender } = render(<Card title="Oak table" titleAs="h2" />);

  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
    'Oak table',
  );

  rerender(<Card title="Oak table" titleAs="p" />);

  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getByText('Oak table').tagName).toBe('P');
});

test('the Card playground changes the level of the title', async () => {
  const user = userEvent.setup();
  render(<Playground />);
  const title = () => screen.getByText('Oak dining table', { selector: 'a' });

  expect(title().closest('h3')).not.toBeNull();

  await user.click(screen.getByRole('radio', { name: 'h2' }));

  expect(screen.getByRole('heading', { level: 2 })).toContainElement(title());
  expect(document.body.textContent).toContain(`titleAs="h2"`);

  await user.click(screen.getByRole('radio', { name: 'Not a heading' }));

  expect(title().closest('h1, h2, h3, h4, h5, h6')).toBeNull();
  expect(title().closest('p')).not.toBeNull();
});

test('<Card /> shows title, text, media and actions', () => {
  const { container } = render(
    <Card
      media={<img src="photo.png" alt="A table" />}
      eyebrow="Oslo"
      title="Oak table"
      description="Seats six"
      actions={<button>Save</button>}
    >
      Extra
    </Card>,
  );
  const card = container.firstChild as HTMLElement;

  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
    'Oak table',
  );
  expect(screen.getByRole('img', { name: 'A table' })).toBeInTheDocument();
  expect(screen.getByText('Oslo')).toBeInTheDocument();
  expect(screen.getByText('Seats six')).toBeInTheDocument();
  expect(screen.getByText('Extra')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  expect(card.style.getPropertyValue('--card-padding')).toBe(
    'var(--spacing-m)',
  );
  expect(card).toHaveAttribute('data-elevation', '0');
  expect(card).toHaveAttribute('data-horizontal', 'false');
});

test('<Card /> leaves out the parts that are not given', () => {
  const { container } = render(<Card>Only content</Card>);

  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect((container.firstChild as HTMLElement).children).toHaveLength(1);
});

test('<Card /> takes as, padding, elevation, horizontal, style and className', () => {
  const { container } = render(
    <Card
      as="article"
      title="Title"
      padding="l"
      elevation="2"
      horizontal
      className="custom"
      style={{ color: 'red' }}
    />,
  );
  const card = container.firstChild as HTMLElement;

  expect(card.tagName).toBe('ARTICLE');
  expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Title');
  expect(card).toHaveClass('custom');
  expect(card.style.color).toBe('red');
  expect(card.style.getPropertyValue('--card-padding')).toBe(
    'var(--spacing-l)',
  );
  expect(card.style.getPropertyValue('--card-elevation')).toBe(
    'var(--shadows-elevation2)',
  );
  expect(card).toHaveAttribute('data-horizontal', 'true');
  expect(card.style.getPropertyValue('--card-direction')).toBe('');
});

test('<Card /> lets CSS pick responsive values for the screen size', () => {
  const { container } = render(
    <Card
      title="Title"
      padding={['s', 'l', 'l']}
      horizontal={[false, true, true]}
    />,
  );
  const card = container.firstChild as HTMLElement;

  expect(card).not.toHaveAttribute('data-horizontal');
  expect(card.style.getPropertyValue('--card-padding')).toBe(
    'var(--dmk-bp-0, var(--spacing-s)) var(--dmk-bp-1, var(--spacing-l)) var(--dmk-bp-2, var(--spacing-l))',
  );
  expect(card.style.getPropertyValue('--card-direction')).toBe(
    'var(--dmk-bp-0, column) var(--dmk-bp-1, row) var(--dmk-bp-2, row)',
  );
  expect(card.style.getPropertyValue('--card-media-flex')).toBe(
    'var(--dmk-bp-0, 0 1 auto) var(--dmk-bp-1, 0 0 min(40%, 240px)) var(--dmk-bp-2, 0 0 min(40%, 240px))',
  );
});

test('<Card /> with a LinkOverlay keeps its other buttons working', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(
    <Card
      title={<LinkOverlay href="/products/1">Oak table</LinkOverlay>}
      actions={<button onClick={onSave}>Save</button>}
    />,
  );

  expect(screen.getByRole('link', { name: 'Oak table' })).toHaveAttribute(
    'href',
    '/products/1',
  );

  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(onSave).toHaveBeenCalledTimes(1);
});

test.each([
  [
    'children',
    <>
      Posted <time>2 days</time> ago
    </>,
  ],
  [
    'a Fragment',
    <>
      <>
        Posted <time>2 days</time> ago
      </>
    </>,
  ],
])(
  '<Card /> keeps text in %s together, so it flows as one paragraph',
  (_, children) => {
    render(<Card title="Order 42">{children}</Card>);

    // The body is a flex column. Each piece of text would be a line.
    const text = screen.getByText('2 days').parentElement!;

    expect(text).toHaveTextContent(/^Posted 2 days ago$/);
    expect(text.tagName).toBe('DIV');
  },
);

test('<Card /> keeps the gap between text and a block after it', () => {
  function Stack({ children }: { children: ReactNode }) {
    return <div>{children}</div>;
  }
  render(
    <Card title="Plan">
      Pro plan for teams.
      <Stack>Price</Stack>
      Billed <strong>yearly</strong>, from <time>May</time>.
    </Card>,
  );

  const body = screen.getByRole('heading').parentElement!;

  // Text and block are items of the body, which has a gap.
  expect(screen.getByText('Pro plan for teams.').parentElement).toBe(body);
  expect(screen.getByText('Price').parentElement).toBe(body);
  expect(body.children).toHaveLength(4);

  const text = screen.getByText('yearly').parentElement!;

  expect(text.parentElement).toBe(body);
  expect(text).toHaveTextContent(/^Billed yearly, from May\.$/);
});

test('<Card /> keeps the state of a child when text next to it comes and goes', async () => {
  const user = userEvent.setup();
  function Form() {
    return <input aria-label="Name" />;
  }

  const card = (error: boolean) => (
    <Card title="Sign up">
      {error && 'Failed'}
      <Form />
    </Card>
  );
  const { rerender } = render(card(false));
  await user.type(screen.getByRole('textbox'), 'Ada');

  rerender(card(true));

  expect(screen.getByText('Failed')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('Ada');

  rerender(card(false));

  expect(screen.getByRole('textbox')).toHaveValue('Ada');
});

const noText = '';

test.each([
  ['the children', noText],
  [
    'a Fragment',
    <>
      {noText}
      <>{noText}</>
    </>,
  ],
])('<Card /> renders nothing for an empty string in %s', (_, empty) => {
  render(
    <Card title="Order 42">
      {empty}
      <p>One</p>
      {empty}
    </Card>,
  );

  const body = screen.getByRole('heading').parentElement!;

  expect([...body.children]).toEqual([
    screen.getByRole('heading'),
    screen.getByText('One'),
  ]);
});

test('<Card /> shows a 0 in the children', () => {
  render(<Card title="Orders">{0}</Card>);

  expect(screen.getByText('0').parentElement).toBe(
    screen.getByRole('heading').parentElement,
  );
});

test.each([
  ['a block', <input key="name" aria-label="Name" />],
  [
    'an inline element',
    <span key="name">
      <input aria-label="Name" />
    </span>,
  ],
])(
  '<Card /> keeps the state of %s when text next to it goes between empty and a value',
  async (_, field) => {
    const user = userEvent.setup();
    const card = (error: string) => (
      <Card title="Sign up">
        {error}
        {field}
      </Card>
    );
    const { rerender } = render(card(''));
    const input = screen.getByRole('textbox');

    await user.type(input, 'Ada');

    rerender(card('Failed'));

    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveValue('Ada');

    rerender(card(''));

    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveValue('Ada');
  },
);

test('<Card /> puts block children straight in the body', () => {
  render(
    <Card title="Order 42">
      <p>One</p>
      <p>Two</p>
    </Card>,
  );

  expect(screen.getByText('One').parentElement).toBe(
    screen.getByRole('heading').parentElement,
  );
});
