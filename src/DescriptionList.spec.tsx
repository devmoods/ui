import { render, screen } from '@testing-library/react';

import { DescriptionItem, DescriptionList } from './DescriptionList';

test('<DescriptionList /> pairs labels with values', () => {
  render(
    <DescriptionList className="custom">
      <DescriptionItem label="Make">Volvo</DescriptionItem>
      <DescriptionItem label="Model" className="item">
        V90
      </DescriptionItem>
    </DescriptionList>,
  );

  const terms = screen.getAllByRole('term');
  const definitions = screen.getAllByRole('definition');
  expect(terms.map((term) => term.textContent)).toEqual(['Make', 'Model']);
  expect(definitions.map((d) => d.textContent)).toEqual(['Volvo', 'V90']);
  expect(terms[1].parentElement).toHaveClass('item');

  const list = terms[0].closest('dl')!;
  expect(list).toHaveClass('custom');
  // Horizontal on every screen size.
  expect(list.style.getPropertyValue('--dl-horizontal-if-true')).toBe(
    'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1, var(--dmk-invalid)) var(--dmk-bp-2, var(--dmk-invalid))',
  );
  expect(list).toHaveAttribute('data-divided', 'false');
  expect(list).toHaveAttribute('data-align', 'start');
});

test('<DescriptionList /> takes horizontal, divided and alignValues', () => {
  const { container } = render(
    <DescriptionList
      horizontal={false}
      divided
      alignValues="end"
      style={{ color: 'red' }}
    />,
  );
  const list = container.firstChild as HTMLElement;

  expect(list.style.getPropertyValue('--dl-horizontal-if-false')).toBe(
    'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1, var(--dmk-invalid)) var(--dmk-bp-2, var(--dmk-invalid))',
  );
  expect(list.style.color).toBe('red');
  expect(list).toHaveAttribute('data-divided', 'true');
  expect(list).toHaveAttribute('data-align', 'end');
});

test('<DescriptionList horizontal /> lets CSS pick the layout for the screen size', () => {
  const { container } = render(
    <DescriptionList horizontal={[false, true, true]} />,
  );
  const list = container.firstChild as HTMLElement;

  expect(list.style.getPropertyValue('--dl-horizontal-if-true')).toBe(
    'var(--dmk-bp-0,) var(--dmk-bp-1, var(--dmk-invalid)) var(--dmk-bp-2, var(--dmk-invalid))',
  );
  expect(list.style.getPropertyValue('--dl-horizontal-if-false')).toBe(
    'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
  );
});
