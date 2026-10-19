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
  expect(list).toHaveAttribute('data-horizontal', 'true');
  expect(list).toHaveAttribute('data-divided', 'false');
  expect(list).toHaveAttribute('data-align', 'start');
});

test('<DescriptionList /> takes horizontal, divided and alignValues', () => {
  const { container } = render(
    <DescriptionList horizontal={false} divided alignValues="end" />,
  );
  const list = container.firstChild as HTMLElement;

  expect(list).toHaveAttribute('data-horizontal', 'false');
  expect(list).toHaveAttribute('data-divided', 'true');
  expect(list).toHaveAttribute('data-align', 'end');
});
