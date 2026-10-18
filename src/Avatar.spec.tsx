import { render, screen } from '@testing-library/react';

import { Avatar } from './Avatar';

test.each([
  ['Kari Nordmann', 'KN'],
  ['  Kari   Nordmann ', 'KN'],
  ['Kari Anne Nordmann', 'KN'],
  ['kari', 'K'],
  ['Kari ', 'K'],
])('<Avatar name="%s" /> shows %s', (name, initials) => {
  render(<Avatar name={name} />);

  expect(screen.getByText(initials)).toBeInTheDocument();
});

test('<Avatar /> keeps the style prop and sets the size', () => {
  const { container } = render(
    <Avatar name="Kari" size={64} style={{ color: 'red' }} />,
  );
  const avatar = container.firstChild as HTMLElement;

  expect(avatar.style.color).toBe('red');
  expect(avatar.style.getPropertyValue('--avatar-size')).toBe('64px');
});

test('<Avatar src /> shows the image', () => {
  render(<Avatar src="kari.jpg" name="Kari" />);

  expect(screen.getByRole('img')).toHaveAttribute('src', 'kari.jpg');
});

test('<Avatar /> is empty without src and name', () => {
  const { container } = render(<Avatar name="" />);

  expect(container.firstChild).toBeEmptyDOMElement();
});
