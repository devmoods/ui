import { render, screen } from '@testing-library/react';

import { Badge, NotificationBadge } from './Badge';
import { LocaleProvider } from './LocaleProvider';
import { nbTexts } from './texts';

test('<Badge /> shows content, merges className, and respects uppercase', () => {
  const { rerender } = render(
    <Badge intent="success" pill className="custom">
      New
    </Badge>,
  );
  const badge = screen.getByText('New');
  expect(badge).toHaveClass('custom');
  expect(badge.className).not.toMatch(/badge-keepCase/);

  rerender(<Badge uppercase={false}>New</Badge>);
  expect(screen.getByText('New').className).toMatch(/badge-keepCase/);
});

test('<NotificationBadge /> renders counts, max caps, dot/pulse, zero hiding, and locale formatting', () => {
  const basic = render(
    <NotificationBadge count={3} style={{ color: 'red' }}>
      Inbox
    </NotificationBadge>,
  );
  const root = basic.container.firstChild as HTMLElement;
  expect(screen.getByText('Inbox')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(root.style.color).toBe('red');
  expect(root.style.getPropertyValue('--notification-badge-gap')).toBe('2px');
  basic.unmount();

  const capped = render(<NotificationBadge count={120} max={99} />);
  expect(screen.getByText('99+')).toBeInTheDocument();
  capped.rerender(<NotificationBadge count={50} max={99} />);
  expect(screen.getByText('50')).toBeInTheDocument();
  capped.unmount();

  const dot = render(<NotificationBadge count={5} dot pulse />);
  const dotEl = dot.container.querySelector('[data-dot]')!;
  expect(dotEl).toHaveAttribute('data-dot', 'true');
  expect(dotEl).toHaveClass('dmk-animate-pulse');
  expect(dotEl).toBeEmptyDOMElement();
  dot.unmount();

  const zero = render(<NotificationBadge count={0} />);
  expect(zero.container.querySelector('[data-dot]')).toBeNull();
  zero.unmount();

  // Locale number formatting (English default vs LocaleProvider).
  const en = render(
    <>
      <NotificationBadge count={1500}>Inbox</NotificationBadge>
      <NotificationBadge count={1500} max={1000}>
        Sent
      </NotificationBadge>
    </>,
  );
  expect(screen.getByText('Inbox')).toHaveTextContent('Inbox1,500');
  expect(screen.getByText('Sent')).toHaveTextContent('Sent1,000+');
  en.unmount();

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

test('<NotificationBadge /> announces screen reader labels in English and localized texts', () => {
  const en = render(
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
  en.unmount();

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
