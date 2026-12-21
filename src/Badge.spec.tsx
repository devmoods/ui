import { render, screen } from '@testing-library/react';

import { Badge, NotificationBadge } from './Badge';
import { LocaleProvider } from './LocaleProvider';
import { nbTexts } from './texts';

test('<Badge /> shows its content', () => {
  render(
    <Badge intent="success" pill className="custom">
      New
    </Badge>,
  );

  expect(screen.getByText('New')).toHaveClass('custom');
});

test('<NotificationBadge /> shows the count next to the children', () => {
  const { container } = render(
    <NotificationBadge count={3} style={{ color: 'red' }}>
      Inbox
    </NotificationBadge>,
  );
  const root = container.firstChild as HTMLElement;

  expect(screen.getByText('Inbox')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(root.style.color).toBe('red');
  expect(root.style.getPropertyValue('--notification-badge-gap')).toBe('2px');
});

test('<NotificationBadge max /> caps the count', () => {
  const { rerender } = render(<NotificationBadge count={120} max={99} />);

  expect(screen.getByText('99+')).toBeInTheDocument();

  rerender(<NotificationBadge count={50} max={99} />);

  expect(screen.getByText('50')).toBeInTheDocument();

  // 0 is a max too, not "no max".
  rerender(<NotificationBadge count={3} max={0} />);

  expect(screen.getByText('0+')).toBeInTheDocument();
});

test('<NotificationBadge dot pulse /> shows a dot without a number', () => {
  const { container } = render(<NotificationBadge count={5} dot pulse />);
  const badge = container.querySelector('[data-dot]')!;

  expect(badge).toHaveAttribute('data-dot', 'true');
  expect(badge).toHaveClass('dmk-animate-pulse');
  expect(badge).toBeEmptyDOMElement();
});

test('<NotificationBadge count={0} /> hides the badge', () => {
  const { container } = render(<NotificationBadge count={0} />);

  expect(container.querySelector('[data-dot]')).toBeNull();
});

test('<Badge uppercase={false} /> keeps the case of the text', () => {
  const { rerender } = render(<Badge>New</Badge>);

  expect(screen.getByText('New').className).not.toMatch(/badge-keepCase/);

  rerender(<Badge uppercase={false}>New</Badge>);

  expect(screen.getByText('New').className).toMatch(/badge-keepCase/);
});

test('<NotificationBadge /> writes the count as the locale does', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <NotificationBadge count={1500}>Inbox</NotificationBadge>
      <NotificationBadge count={1500} max={1000}>
        Sent
      </NotificationBadge>
    </LocaleProvider>,
  );

  expect(screen.getByText('Inbox')).toHaveTextContent('Inbox1 500');
  expect(screen.getByText('Sent')).toHaveTextContent('Sent1 000+');
});

test('<NotificationBadge /> writes the count in English without a locale', () => {
  render(
    <>
      <NotificationBadge count={1500}>Inbox</NotificationBadge>
      <NotificationBadge count={1500} max={1000}>
        Sent
      </NotificationBadge>
    </>,
  );

  expect(screen.getByText('Inbox')).toHaveTextContent('Inbox1,500');
  expect(screen.getByText('Sent')).toHaveTextContent('Sent1,000+');
});

test('<NotificationBadge /> tells screen readers the count in words', () => {
  render(
    <>
      <button type="button">
        <NotificationBadge count={4}>
          <svg aria-hidden />
        </NotificationBadge>
      </button>
      <button type="button">
        <NotificationBadge count={1}>Inbox</NotificationBadge>
      </button>
      <button type="button">
        <NotificationBadge count={120} max={99}>
          <svg aria-hidden />
        </NotificationBadge>
      </button>
      <button type="button">
        <NotificationBadge count={3} dot>
          <svg aria-hidden />
        </NotificationBadge>
      </button>
      <button type="button">
        <NotificationBadge count={3} dot label="Orders waiting">
          <svg aria-hidden />
        </NotificationBadge>
      </button>
    </>,
  );

  expect(screen.getByRole('button', { name: '4 new' })).toBeInTheDocument();
  // jsdom leaves out the space before the hidden text, a browser does not.
  expect(screen.getByText('Inbox').closest('button')).toHaveTextContent(
    'Inbox1 1 new',
  );
  expect(screen.getByRole('button', { name: '99+ new' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Orders waiting' }),
  ).toBeInTheDocument();
});

test('<NotificationBadge /> uses the texts of the locale', () => {
  render(
    <LocaleProvider locale="nb-NO" texts={nbTexts}>
      <button type="button">
        <NotificationBadge count={1500} />
      </button>
      <button type="button">
        <NotificationBadge count={1} dot />
      </button>
    </LocaleProvider>,
  );

  expect(
    screen.getByRole('button', { name: '1\u00a0500 nye' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nytt' })).toBeInTheDocument();
});

test('<NotificationBadge dot gap /> forwards gap via --notification-badge-gap', () => {
  const { container, rerender } = render(<NotificationBadge count={1} dot />);
  const root = container.firstChild as HTMLElement;

  expect(root.style.getPropertyValue('--notification-badge-gap')).toBe('');

  rerender(<NotificationBadge count={1} dot gap="6px" />);

  expect(root.style.getPropertyValue('--notification-badge-gap')).toBe('6px');
});
