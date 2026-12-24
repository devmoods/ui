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

test('<Panel padding /> takes a responsive value', () => {
  const { container } = render(<Panel padding={['s', 'xl', 'xl']} />);

  expect(
    (container.firstChild as HTMLElement).style.getPropertyValue(
      '--panel-padding',
    ),
  ).toBe(
    'var(--dmk-bp-0, var(--spacing-s)) var(--dmk-bp-1, var(--spacing-xl)) var(--dmk-bp-2, var(--spacing-xl))',
  );
});

test('<Panel /> does not put the title in an attribute', () => {
  const { container } = render(
    <Panel title={<strong>Settings</strong>}>Content</Panel>,
  );

  expect(container.firstElementChild).not.toHaveAttribute('data-title');
  expect(screen.getByText('Settings').tagName).toBe('STRONG');
});

test('<Panel /> treats false and empty string title as absent, but keeps 0', () => {
  const { container, rerender } = render(<Panel title={false}>Content</Panel>);

  expect(container.firstElementChild!.children).toHaveLength(0);

  rerender(<Panel title="">Content</Panel>);

  expect(container.firstElementChild!.children).toHaveLength(0);

  rerender(<Panel title={0}>Content</Panel>);

  expect(container.firstElementChild!.children).toHaveLength(1);
  expect(screen.getByText('0')).toBeInTheDocument();
});
