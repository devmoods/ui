import { render } from '@testing-library/react';

import { Grid } from './Grid';

test('<Grid /> sets the item width and spacing', () => {
  const { container } = render(
    <Grid className="custom" style={{ color: 'red' }}>
      <div />
    </Grid>,
  );
  const grid = container.firstChild as HTMLElement;

  expect(grid).toHaveClass('custom');
  expect(grid.style.color).toBe('red');
  expect(grid.style.getPropertyValue('--grid-min-item-width')).toBe('240px');
  expect(grid.style.getPropertyValue('--grid-spacing')).toBe(
    'var(--spacing-m)',
  );
});

test('<Grid spacing /> takes a responsive value', () => {
  const { container } = render(<Grid spacing={['s', 'm', 'l']} />);

  expect(
    (container.firstChild as HTMLElement).style.getPropertyValue(
      '--grid-spacing',
    ),
  ).toBe(
    'var(--dmk-bp-0, var(--spacing-s)) var(--dmk-bp-1, var(--spacing-m)) var(--dmk-bp-2, var(--spacing-l))',
  );
});

test('<Grid as="ul" minItemWidth spacing /> takes a string width', () => {
  const { container } = render(
    <Grid as="ul" minItemWidth="12rem" spacing="l" />,
  );
  const grid = container.firstChild as HTMLElement;

  expect(grid.tagName).toBe('UL');
  expect(grid.style.getPropertyValue('--grid-min-item-width')).toBe('12rem');
  expect(grid.style.getPropertyValue('--grid-spacing')).toBe(
    'var(--spacing-l)',
  );
});
