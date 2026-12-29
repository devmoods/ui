import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { Card } from './Card';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Panel } from './Panel';
import { createTheme, type Theme, ThemeProvider } from './theme';
import { ThemeScope } from './ThemeScope';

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

describe('the grouped look', () => {
  const isGrouped = (name: string) =>
    // In the tests a class keeps its name, with a hash after it.
    screen.getByRole('list', { name }).className.includes('grouped');

  test('comes from the theme, and the prop wins', () => {
    render(
      <ThemeProvider
        theme={createTheme({ listGroup: { appearance: 'grouped' } })}
      >
        <ListGroup aria-label="Theme" />
        <ListGroup aria-label="Prop" appearance="default" />
      </ThemeProvider>,
    );

    expect(isGrouped('Theme')).toBe(true);
    expect(isGrouped('Prop')).toBe(false);
  });

  test('is off without the token, also in a theme from an older version', () => {
    const { listGroup: _, ...tokens } = createTheme({}).tokens as Record<
      string,
      unknown
    >;
    render(
      <>
        <ListGroup aria-label="No theme" />
        <ThemeProvider
          theme={{ ...createTheme({}), tokens } as unknown as Theme}
        >
          <ListGroup aria-label="Old theme" />
        </ThemeProvider>
      </>,
    );

    expect(isGrouped('No theme')).toBe(false);
    expect(isGrouped('Old theme')).toBe(false);
  });

  test('follows a ThemeScope, and its corners do not leak into it', () => {
    const grouped = createTheme({
      listGroup: { appearance: 'grouped', radius: '7px' },
    });
    render(
      <ThemeProvider theme={grouped}>
        <ThemeScope theme={createTheme({})}>
          <ListGroup aria-label="Default scope" />
        </ThemeScope>
        <ThemeScope theme={grouped}>
          <ListGroup aria-label="Grouped scope" />
        </ThemeScope>
      </ThemeProvider>,
    );
    const radiusIn = (name: string) =>
      screen
        .getByRole('list', { name })
        .parentElement!.style.getPropertyValue('--list-group-radius');

    expect(isGrouped('Default scope')).toBe(false);
    expect(isGrouped('Grouped scope')).toBe(true);
    expect(radiusIn('Default scope')).toBe('initial');
    expect(radiusIn('Grouped scope')).toBe('7px');
  });

  test('in a ThemeProvider in a ThemeScope it follows the scope, like the colors', () => {
    const grouped = createTheme({ listGroup: { appearance: 'grouped' } });
    render(
      <ThemeProvider theme={createTheme({})}>
        <ThemeScope theme={createTheme({})}>
          <ThemeProvider theme={grouped}>
            <ListGroup aria-label="In a default scope" />
          </ThemeProvider>
        </ThemeScope>
        <ThemeScope theme={grouped}>
          <ThemeProvider theme={createTheme({})}>
            <ListGroup aria-label="In a grouped scope" />
          </ThemeProvider>
        </ThemeScope>
      </ThemeProvider>,
    );

    expect(isGrouped('In a default scope')).toBe(false);
    expect(isGrouped('In a grouped scope')).toBe(true);
  });

  test('has its own padding, until the app sets one', () => {
    const paddingOf = (name: string) =>
      screen
        .getByRole('list', { name })
        .style.getPropertyValue('--list-group-padding');
    render(
      <>
        <ListGroup aria-label="Own" appearance="grouped" />
        <ListGroup aria-label="App" appearance="grouped" padding="l" />
        <ListGroup aria-label="Flush" appearance="grouped" flush />
      </>,
    );

    expect(paddingOf('Own')).toBe('');
    expect(paddingOf('App')).toBe('var(--spacing-l)');
    expect(paddingOf('Flush')).toBe('var(--spacing-s)');
  });
});

describe('header and footer', () => {
  test('the header names the list, without the count', () => {
    const ref = createRef<HTMLUListElement>();
    render(
      <ListGroup
        ref={ref}
        className="mine"
        header="Waiting"
        headerCount={0}
        headerAs="h3"
        footer="Sent before 16:00"
      />,
    );

    const list = screen.getByRole('list', { name: 'Waiting' });

    expect(list).toBe(ref.current);
    expect(list).toHaveClass('mine');
    expect(
      screen.getByRole('heading', { name: 'Waiting', level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Sent before 16:00')).toBeInTheDocument();
  });

  test('a list of divs gets a role with the name, and an own name wins', () => {
    render(
      <>
        <ListGroup as="div" header="Trips" />
        <ListGroup header="People" aria-label="Members" />
      </>,
    );

    expect(screen.getByRole('group', { name: 'Trips' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Members' })).toBeInTheDocument();
  });

  test('no element around the list without them', () => {
    const { container } = render(<ListGroup headerCount={3} />);

    expect(container.firstElementChild).toBe(screen.getByRole('list'));
    expect(screen.queryByText('3')).toBeNull();
  });

  test('an empty header has no heading, and the count needs a header', () => {
    render(<ListGroup header={false} headerCount={3} footer="" />);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByText('3')).toBeNull();
    expect(screen.getByRole('list')).not.toHaveAttribute('aria-labelledby');
  });

  test('what is typed in a row stays when they come and go', async () => {
    const user = userEvent.setup();
    const list = (header?: string, footer?: string) => (
      <ListGroup aria-label="Order" header={header} footer={footer}>
        <ListGroupItem>
          <input aria-label="Note" />
        </ListGroupItem>
      </ListGroup>
    );
    const { rerender } = render(list());
    const note = screen.getByLabelText('Note');
    await user.type(note, 'Hi');

    for (const slots of [
      [undefined, 'Too short'],
      ['Order', 'Too short'],
      ['Order', undefined],
      [undefined, undefined],
    ]) {
      rerender(list(...slots));

      expect(screen.getByLabelText('Note')).toBe(note);
    }

    expect(note).toHaveValue('Hi');
    expect(note).toHaveFocus();
  });
});

test('chevron and marker are not read, and the chevron is after the end', () => {
  render(
    <ListGroup>
      <ListGroupItem chevron marker="warning" end={<b>3</b>}>
        Order
      </ListGroupItem>
    </ListGroup>,
  );
  const row = screen.getByRole('listitem');

  expect(row).toHaveAttribute('data-marker', 'warning');
  expect(row).toHaveTextContent(/^Order3$/);
  expect(screen.getByText('3').nextElementSibling).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});

describe('in a MobileNavigationStack', () => {
  function Trips({
    appearance,
    slots,
  }: {
    appearance?: 'grouped';
    slots?: { footer: string };
  }) {
    const [page, setPage] = useState<string>();
    const views = [
      {
        key: 'trips',
        content: (
          <>
            <button onClick={() => setPage('Settings')}>Settings</button>
            <ListGroup appearance={appearance} {...slots}>
              {['Bergen', 'Kyoto'].map((name) => (
                <ListGroupItem
                  key={name}
                  title={
                    <LinkOverlay as="button" onClick={() => setPage(name)}>
                      {name}
                    </LinkOverlay>
                  }
                  end={
                    <button onClick={() => setPage(name)}>More {name}</button>
                  }
                />
              ))}
            </ListGroup>
          </>
        ),
      },
      ...(page ? [{ key: page, content: <p>Page {page}</p> }] : []),
    ];
    return (
      <>
        <MobileNavigationStack
          views={views}
          animate={false}
          onBack={() => setPage(undefined)}
        />
        <button onClick={() => setPage(undefined)}>Back</button>
      </>
    );
  }

  const lit = () =>
    Array.from(
      document.querySelectorAll('[data-lit]'),
      (row) => row.querySelector('[data-link-overlay]')!.textContent,
    );

  test('the row that opened a page is lit until the user is back', async () => {
    const user = userEvent.setup();
    render(<Trips appearance="grouped" />);

    await user.click(screen.getByRole('button', { name: 'Kyoto' }));

    expect(lit()).toEqual(['Kyoto']);

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(lit()).toEqual([]);

    // Another button opens the page after a row was used.
    await user.click(screen.getByRole('button', { name: 'Settings' }));

    expect(lit()).toEqual([]);
  });

  test('the row fades on the way back, and a row can open again before that', async () => {
    const ends: (() => void)[] = [];
    Element.prototype.getAnimations = function getAnimations() {
      const finished = new Promise<Animation>((resolve) =>
        ends.push(() => resolve({} as Animation)),
      );
      return [{ animationName: 'fade', finished }] as unknown as Animation[];
    };
    const user = userEvent.setup();
    render(<Trips appearance="grouped" />);
    const row = () => document.querySelector('[data-lit]');

    await user.click(screen.getByRole('button', { name: 'Kyoto' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(row()).toHaveAttribute('data-lit', 'fading');

    await user.click(screen.getByRole('button', { name: 'Kyoto' }));
    await act(async () => ends.forEach((end) => end()));

    expect(row()).toHaveAttribute('data-lit', '');

    await user.click(screen.getByRole('button', { name: 'Back' }));
    await act(async () => ends.forEach((end) => end()));

    expect(row()).toBeNull();

    delete (Element.prototype as Partial<Element>).getAnimations;
  });

  test('also when the list got a footer, and is another element', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    const { rerender } = render(<Trips appearance="grouped" />);
    const before = screen.getByRole('list');
    rerender(<Trips appearance="grouped" slots={{ footer: 'Two trips' }} />);

    expect(screen.getByRole('list')).not.toBe(before);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('footer={error}');

    warn.mockRestore();

    await user.click(screen.getByRole('button', { name: 'Kyoto' }));

    expect(lit()).toEqual(['Kyoto']);
  });

  test('not from another button in the row, or in the default look', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Trips appearance="grouped" />);

    await user.click(screen.getByRole('button', { name: 'More Kyoto' }));

    expect(screen.getByText('Page Kyoto')).toBeInTheDocument();
    expect(lit()).toEqual([]);

    unmount();
    render(<Trips />);
    await user.click(screen.getByRole('button', { name: 'Kyoto' }));

    expect(lit()).toEqual([]);
  });
});
