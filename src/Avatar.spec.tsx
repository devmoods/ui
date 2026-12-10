import { fireEvent, render, screen } from '@testing-library/react';
import { type ComponentProps } from 'react';

import { Avatar } from './Avatar';

test('<Avatar /> derives initials, handles empty/whitespace names, and merges size with style', () => {
  const cases = [
    ['Kari Nordmann', 'KN'],
    ['  Kari   Nordmann ', 'KN'],
    ['Kari Anne Nordmann', 'KN'],
    ['kari', 'K'],
    ['Kari ', 'K'],
  ] as const;

  for (const [name, initials] of cases) {
    const { unmount } = render(<Avatar name={name} />);
    expect(screen.getByText(initials), `name="${name}"`).toBeInTheDocument();
    unmount();
  }

  const styled = render(
    <Avatar name="Kari" size={64} style={{ color: 'red' }} />,
  );
  const avatar = styled.container.firstChild as HTMLElement;
  expect(avatar.style.color).toBe('red');
  expect(avatar.style.getPropertyValue('--avatar-size')).toBe('64px');
  styled.unmount();

  const empty = render(<Avatar name="" />);
  expect(empty.container.firstChild).toBeEmptyDOMElement();
  empty.unmount();

  const whitespace = render(<Avatar name="   " />);
  expect(whitespace.container.firstChild).toBeEmptyDOMElement();
  expect(whitespace.container.firstChild).not.toHaveAttribute('role');
  expect(whitespace.container.firstChild).not.toHaveAttribute('aria-label');
});

test('<Avatar /> names images and initials by name or aria-label', () => {
  const withSrc = render(<Avatar src="kari.jpg" name="Kari Nordmann" />);
  const avatar = screen.getByRole('img', { name: 'Kari Nordmann' });
  expect(avatar).toBe(withSrc.container.firstChild);
  const image = withSrc.container.querySelector('img')!;
  expect(image).toHaveAttribute('src', 'kari.jpg');
  expect(image).toHaveAttribute('alt', '');
  withSrc.unmount();

  const withInitials = render(<Avatar name="Kari Nordmann" />);
  expect(screen.getByRole('img', { name: 'Kari Nordmann' })).toHaveTextContent(
    'KN',
  );
  withInitials.unmount();

  render(<Avatar name="Kari" aria-label="Kari, online" />);
  expect(screen.getByRole('img', { name: 'Kari, online' })).toBeInTheDocument();
});

test('<Avatar src /> falls back to initials on error and resets when src changes', () => {
  const { container, rerender } = render(
    <Avatar src="missing.jpg" name="Kari Nordmann" />,
  );
  const image = container.querySelector('img')!;

  expect(image).toHaveAttribute('data-fit', 'cover');
  // CSS hides a photo with data-state="error" and shows the initials.
  fireEvent.error(image);
  expect(image).toHaveAttribute('data-state', 'error');
  expect(image.nextElementSibling).toHaveTextContent('KN');

  rerender(<Avatar src="kari.jpg" name="Kari" />);
  const first = container.querySelector('img')!;
  fireEvent.load(first);
  expect(first).toHaveAttribute('data-state', 'loaded');

  rerender(<Avatar src="ola.jpg" name="Ola" />);
  const second = container.querySelector('img')!;
  // A "loaded" state from the last photo would hide the new initials.
  expect(second).toHaveAttribute('src', 'ola.jpg');
  expect(second).not.toHaveAttribute('data-state', 'loaded');
});

test('<Avatar /> respects polymorphic as, explicit role, and aria-hidden', () => {
  const asButton = render(
    <Avatar as="button" type="button" name="Kari Nordmann" />,
  );
  const button = screen.getByRole('button', { name: 'Kari Nordmann' });
  expect(button).not.toHaveAttribute('role');
  expect(screen.queryByRole('img')).toBeNull();
  asButton.unmount();

  const asLink = render(<Avatar as="a" href="/kari" name="Kari Nordmann" />);
  expect(
    screen.getByRole('link', { name: 'Kari Nordmann' }),
  ).not.toHaveAttribute('role');
  asLink.unmount();

  const Link = ({ children, ...props }: ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  );
  const asComponent = render(
    <Avatar as={Link} href="/kari" name="Kari Nordmann" />,
  );
  expect(
    screen.getByRole('link', { name: 'Kari Nordmann' }),
  ).not.toHaveAttribute('role');
  asComponent.unmount();

  const explicitRole = render(
    <>
      <Avatar role="presentation" name="Kari" aria-hidden />
      <Avatar role="button" tabIndex={0} name="Ola" />
    </>,
  );
  expect(screen.getByRole('button', { name: 'Ola' })).toBeInTheDocument();
  expect(screen.queryByRole('img')).toBeNull();
  explicitRole.unmount();

  const hidden = render(<Avatar src="kari.jpg" name="Kari" aria-hidden />);
  const hiddenEl = hidden.container.firstChild as HTMLElement;
  expect(hiddenEl).not.toHaveAttribute('role');
  expect(hiddenEl).not.toHaveAttribute('aria-label');
  expect(screen.queryByRole('img')).toBeNull();
  hidden.unmount();

  const hiddenWithLabel = render(
    <Avatar name="Kari" aria-hidden="true" aria-label="Kari" />,
  );
  expect(hiddenWithLabel.container.firstChild).toHaveAttribute(
    'aria-label',
    'Kari',
  );
  expect(hiddenWithLabel.container.firstChild).not.toHaveAttribute('role');
});
