// Where it is, the room it makes and that it goes away while the user types is
// checked in a browser (e2e/next/tests/mobile-tab-bar.spec.ts), as jsdom has no
// layout.
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { MobileTabBar, MobileTabBarItem } from './MobileTabBar';

const screensOf = (bar: HTMLElement) =>
  bar.parentElement!.getAttribute('data-screens');

test('the bar is a nav with a name, and takes normal props', () => {
  const ref = createRef<HTMLElement>();
  render(
    <MobileTabBar ref={ref} className="mine" style={{ gap: 4 }} id="tabs">
      Links
    </MobileTabBar>,
  );
  const bar = screen.getByRole('navigation', { name: 'Main pages' });

  expect(ref.current).toBe(bar);
  expect(bar).toHaveClass('mine');
  expect(bar).toHaveStyle({ gap: '4px' });
  expect(bar).toHaveAttribute('id', 'tabs');
});

test('the name of the bar follows the language, and a prop wins', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <MobileTabBar />
      <MobileTabBar aria-label="Tur" />
    </LocaleProvider>,
  );

  expect(screen.getAllByRole('navigation').map((bar) => bar.ariaLabel)).toEqual(
    ['Hovedsider', 'Tur'],
  );
});

test.each([
  [undefined, '0'],
  [true, '0 1 2'],
  [false, ''],
  [[true, true, false] as [boolean, boolean, boolean], '0 1'],
])('show={%j} makes room on the screens %j', (show, screens) => {
  render(<MobileTabBar show={show} data-testid="bar" />);

  expect(screensOf(screen.getByTestId('bar'))).toBe(screens);
});

test('show takes a boolean from a variable', () => {
  const isPhoneApp = Boolean(screen);
  render(<MobileTabBar show={isPhoneApp} data-testid="bar" />);

  expect(screensOf(screen.getByTestId('bar'))).toBe('0 1 2');
});

test('an item is a link, with the name before the count', () => {
  render(
    <MobileTabBarItem
      href="/news"
      icon={<svg />}
      count={4}
      aria-current="page"
      className="mine"
    >
      News
    </MobileTabBarItem>,
  );
  const link = screen.getByRole('link', { name: 'News 4 new' });

  expect(link).toHaveAttribute('href', '/news');
  expect(link).toHaveAttribute('aria-current', 'page');
  expect(link).toHaveClass('mine');
});

test('a large count is cut, and can have a text of its own', () => {
  render(
    <MobileTabBarItem
      href="/news"
      icon={<svg />}
      count={120}
      countLabel="120 messages"
    >
      News
    </MobileTabBarItem>,
  );

  expect(
    screen.getByRole('link', { name: 'News 120 messages' }),
  ).toHaveTextContent('99+');
});

test('no count shows for 0', () => {
  render(
    <MobileTabBarItem href="/news" icon={<svg />} count={0}>
      News
    </MobileTabBarItem>,
  );

  expect(screen.getByRole('link').textContent?.trim()).toBe('News');
});

test('the icons are not read, also when they have a title', () => {
  render(
    <MobileTabBarItem
      href="/"
      icon={<span>outline</span>}
      activeIcon={<span>filled</span>}
    >
      Home
    </MobileTabBarItem>,
  );

  expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
});

test('an item as a button does not submit a form', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((event: React.SubmitEvent) => event.preventDefault());
  const onClick = vi.fn();
  render(
    <form onSubmit={onSubmit}>
      <MobileTabBarItem as="button" icon={<svg />} onClick={onClick}>
        Home
      </MobileTabBarItem>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Home' }));

  expect(onClick).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
});
