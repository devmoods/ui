import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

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
  // Horizontal on every screen size, set by the CSS.
  expect(list).toHaveAttribute('data-horizontal', 'true');
  expect(list).not.toHaveAttribute('style');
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

  expect(list).toHaveAttribute('data-horizontal', 'false');
  expect(list.style.color).toBe('red');
  expect(list).toHaveAttribute('data-divided', 'true');
  expect(list).toHaveAttribute('data-align', 'end');
});

test('<DescriptionList horizontal /> lets CSS pick the layout for the screen size', () => {
  const { container } = render(
    <DescriptionList
      horizontal={[false, true, true]}
      style={{ color: 'red' }}
    />,
  );
  const list = container.firstChild as HTMLElement;

  expect(list).not.toHaveAttribute('data-horizontal');
  expect(list.style.getPropertyValue('--dmk-dl-horizontal-if-true')).toBe(
    'var(--dmk-bp-0,) var(--dmk-bp-1, var(--dmk-invalid)) var(--dmk-bp-2, var(--dmk-invalid))',
  );
  expect(list.style.getPropertyValue('--dmk-dl-horizontal-if-false')).toBe(
    'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
  );
  expect(list.style.color).toBe('red');
});

test('<DescriptionItem /> takes style, ref and HTML props', () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <DescriptionList>
      <DescriptionItem
        ref={ref}
        label="Status"
        className="item"
        style={{ color: 'red' }}
        data-testid="status"
        id="status"
      >
        Shipped
      </DescriptionItem>
    </DescriptionList>,
  );

  const item = screen.getByTestId('status');

  expect(ref.current).toBe(item);
  expect(item).toHaveClass('item');
  expect(item).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  expect(item).toHaveAttribute('id', 'status');
  expect(screen.getByRole('term')).toHaveTextContent('Status');
});
