import { act, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentProps } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { Avatar } from './Avatar';

test.each([
  ['Kari Nordmann', 'KN'],
  ['  Kari   Nordmann ', 'KN'],
  ['Kari Anne Nordmann', 'KN'],
  ['kari', 'K'],
  ['Kari ', 'K'],
  ['😀 Smith', '😀S'],
  ['👩‍💻 Dev', '👩‍💻D'],
  ['E\u0301mile', 'E\u0301'],
  ['👍🏽 Ok', '👍🏽O'],
  ['🇳🇴 Nord', '🇳🇴N'],
  ['❤️ Love', '❤️L'],
  ['क्षितिज शर्मा', 'क्षिश'],
  ['\u1112\u1161\u11AB \uAE40', '\u1112\u1161\u11AB\uAE40'],
])('<Avatar name="%s" /> shows %s', (name, initials) => {
  render(<Avatar name={name} />);

  expect(screen.getByText(initials)).toBeInTheDocument();
});

test('<Avatar name /> keeps emoji whole without Intl.Segmenter', () => {
  vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
  try {
    render(<Avatar name="👩‍💻 Dev" />);

    expect(screen.getByText('👩‍💻D')).toBeInTheDocument();
  } finally {
    vi.unstubAllGlobals();
  }
});

// The server and a browser without Intl.Segmenter must show the same
// letters, or hydration fails.
test('<Avatar name /> hydrates without Intl.Segmenter', async () => {
  // The fallback splits this first letter, Intl.Segmenter does not.
  const name = 'क्षितिज शर्मा';
  const html = renderToString(<Avatar name={name} />);
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  const onRecoverableError = vi.fn();
  vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
  try {
    await act(async () => {
      hydrateRoot(container, <Avatar name={name} />, { onRecoverableError });
    });

    // It keeps the letters from the server.
    expect(container).toHaveTextContent('क्षिश');
    expect(onRecoverableError).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    container.remove();
  }
});

test('<Avatar /> keeps the style prop and sets the size', () => {
  const { container } = render(
    <Avatar name="Kari" size={64} style={{ color: 'red' }} />,
  );
  const avatar = container.firstChild as HTMLElement;

  expect(avatar.style.color).toBe('red');
  expect(avatar.style.getPropertyValue('--avatar-size')).toBe('64px');
});

test('<Avatar src /> shows the image, named by name', () => {
  const { container } = render(<Avatar src="kari.jpg" name="Kari Nordmann" />);

  const avatar = screen.getByRole('img', { name: 'Kari Nordmann' });

  expect(avatar).toBe(container.firstChild);

  const image = container.querySelector('img')!;

  expect(image).toHaveAttribute('src', 'kari.jpg');
  expect(image).toHaveAttribute('alt', '');
});

test('<Avatar name /> with initials is named by name', () => {
  render(<Avatar name="Kari Nordmann" />);

  expect(screen.getByRole('img', { name: 'Kari Nordmann' })).toHaveTextContent(
    'KN',
  );
});

test('<Avatar aria-label /> wins over name', () => {
  render(<Avatar name="Kari" aria-label="Kari, online" />);

  expect(screen.getByRole('img', { name: 'Kari, online' })).toBeInTheDocument();
});

test('<Avatar as="button" /> stays a button, named by name', () => {
  render(<Avatar as="button" type="button" name="Kari Nordmann" />);

  const button = screen.getByRole('button', { name: 'Kari Nordmann' });

  expect(button).not.toHaveAttribute('role');
  expect(screen.queryByRole('img')).toBeNull();
});

test('<Avatar as="a" href /> stays a link, named by name', () => {
  render(<Avatar as="a" href="/kari" name="Kari Nordmann" />);

  expect(
    screen.getByRole('link', { name: 'Kari Nordmann' }),
  ).not.toHaveAttribute('role');
});

test('<Avatar as={Component} /> leaves the role to the component', () => {
  const Link = ({ children, ...props }: ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  );
  render(<Avatar as={Link} href="/kari" name="Kari Nordmann" />);

  expect(
    screen.getByRole('link', { name: 'Kari Nordmann' }),
  ).not.toHaveAttribute('role');
});

test('<Avatar role /> keeps the role from the props', () => {
  render(<Avatar role="presentation" name="Kari" aria-hidden />);
  render(<Avatar role="button" tabIndex={0} name="Ola" />);

  expect(screen.getByRole('button', { name: 'Ola' })).toBeInTheDocument();
  expect(screen.queryByRole('img')).toBeNull();
});

test('<Avatar aria-hidden /> next to a visible name has no role or name', () => {
  const { container } = render(
    <Avatar src="kari.jpg" name="Kari" aria-hidden />,
  );
  const avatar = container.firstChild as HTMLElement;

  expect(avatar).not.toHaveAttribute('role');
  expect(avatar).not.toHaveAttribute('aria-label');
  expect(screen.queryByRole('img')).toBeNull();
});

test('<Avatar aria-hidden aria-label /> keeps the aria-label', () => {
  const { container } = render(
    <Avatar name="Kari" aria-hidden="true" aria-label="Kari" />,
  );

  expect(container.firstChild).toHaveAttribute('aria-label', 'Kari');
  expect(container.firstChild).not.toHaveAttribute('role');
});

test('<Avatar /> is empty without src and name', () => {
  const { container } = render(<Avatar name="" />);

  expect(container.firstChild).toBeEmptyDOMElement();
});

test('<Avatar /> treats whitespace-only name as empty', () => {
  const { container } = render(<Avatar name="   " />);

  expect(container.firstChild).toBeEmptyDOMElement();
  expect(container.firstChild).not.toHaveAttribute('role');
  expect(container.firstChild).not.toHaveAttribute('aria-label');
});

test('<Avatar src name /> has the initials to show when the photo fails', () => {
  const { container } = render(
    <Avatar src="missing.jpg" name="Kari Nordmann" />,
  );
  const image = container.querySelector('img')!;

  expect(image).toHaveAttribute('data-fit', 'cover');

  // CSS hides a photo with data-state="error" and shows the initials.
  fireEvent.error(image);

  expect(image).toHaveAttribute('data-state', 'error');
  expect(image.nextElementSibling).toHaveTextContent('KN');
});

test('<Avatar /> starts over when src changes', () => {
  const { container, rerender } = render(<Avatar src="kari.jpg" name="Kari" />);
  const first = container.querySelector('img')!;
  fireEvent.load(first);

  expect(first).toHaveAttribute('data-state', 'loaded');

  rerender(<Avatar src="ola.jpg" name="Ola" />);
  const second = container.querySelector('img')!;

  // A "loaded" state from the last photo would hide the new initials.
  expect(second).toHaveAttribute('src', 'ola.jpg');
  expect(second).not.toHaveAttribute('data-state', 'loaded');
});

// An aria-label replaces the visible initials as the name (axe
// label-content-name-mismatch). The name comes from hidden text inside, and
// the initials are hidden, so the name is read once.
test.each([
  [
    'a button',
    <Avatar key="b" as="button" type="button" name="Ingrid Haugen" />,
    'button',
  ],
  [
    'a link',
    <Avatar key="a" as="a" href="/ingrid" name="Ingrid Haugen" />,
    'link',
  ],
  [
    'a role',
    <Avatar key="r" role="button" tabIndex={0} name="Ingrid Haugen" />,
    'button',
  ],
] as const)(
  '<Avatar /> as %s is named by text inside, not aria-label',
  (_, avatar, role) => {
    render(avatar);

    const element = screen.getByRole(role, { name: 'Ingrid Haugen' });

    expect(element).not.toHaveAttribute('aria-label');
    expect(screen.getByText('IH')).toHaveAttribute('aria-hidden', 'true');
  },
);

test('<Avatar as="button" src /> is named by name, not by the photo', () => {
  render(
    <Avatar as="button" type="button" src="ingrid.jpg" name="Ingrid Haugen" />,
  );

  expect(
    screen.getByRole('button', { name: 'Ingrid Haugen' }),
  ).not.toHaveAttribute('aria-label');
});

test('<Avatar as="button" aria-label /> keeps the aria-label', () => {
  render(
    <Avatar as="button" type="button" name="Ingrid" aria-label="Open menu" />,
  );

  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-label',
    'Open menu',
  );
});
