import { render, screen } from '@testing-library/react';

import { Panel } from './Panel';

test('<Panel /> shows the title and children with default spacing', () => {
  const { container } = render(<Panel title="Settings">Content</Panel>);
  const panel = container.firstChild as HTMLElement;

  expect(screen.getByText('Settings')).toBeInTheDocument();
  expect(screen.getByText('Content')).toBeInTheDocument();
  expect(panel.style.getPropertyValue('--panel-padding')).toBe(
    'var(--spacing-m)',
  );
  expect(panel.style.getPropertyValue('--panel-elevation')).toBe(
    'var(--shadows-elevation0)',
  );
  expect(panel).toHaveAttribute('data-transparent', 'false');
});

test('<Panel /> takes padding, elevation, style and className', () => {
  const { container } = render(
    <Panel
      as="section"
      padding="l"
      elevation="2"
      transparent
      className="custom"
      style={{ color: 'red' }}
    />,
  );
  const panel = container.firstChild as HTMLElement;

  expect(panel.tagName).toBe('SECTION');
  expect(panel).toHaveClass('custom');
  expect(panel.style.color).toBe('red');
  expect(panel.style.getPropertyValue('--panel-padding')).toBe(
    'var(--spacing-l)',
  );
  expect(panel).toHaveAttribute('data-elevation', '2');
  expect(panel).toHaveAttribute('data-transparent', 'true');
});
