import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import {
  PaginationControls,
  PaginationControlsRowLimitSelect,
  usePaginationControls,
} from './PaginationControls';

const items = (count: number) => Array.from({ length: count }, (_, i) => i);

test('paginate returns the items on the current page', () => {
  const { result } = renderHook(() => usePaginationControls(25));

  act(() => result.current.props.onPageChange(3));

  expect(result.current.props.page).toBe(3);
  expect(result.current.paginate(items(25))).toEqual(items(25).slice(20));
});

test('stays on a page that exists when the total shrinks', () => {
  const { result, rerender } = renderHook(
    ({ total }) => usePaginationControls(total),
    { initialProps: { total: 100 } },
  );
  act(() => result.current.props.onPageChange(5));

  rerender({ total: 15 });

  expect(result.current.props.page).toBe(2);
  expect(result.current.paginate(items(15))).toEqual(items(15).slice(10));

  // It does not jump back to page 5 when the total grows again.
  rerender({ total: 100 });
  expect(result.current.props.page).toBe(2);
});

test('shows page 1 when there are no items', () => {
  const { result, rerender } = renderHook(
    ({ total }) => usePaginationControls(total),
    { initialProps: { total: 30 } },
  );
  act(() => result.current.props.onPageChange(3));

  rerender({ total: 0 });

  expect(result.current.props.page).toBe(1);
});

test('changing the page size keeps the page within range', () => {
  const { result } = renderHook(() => usePaginationControls(30));
  act(() => result.current.props.onPageChange(3));

  act(() => result.current.props.onLimitChange(20));

  expect(result.current.props.limit).toBe(20);
  expect(result.current.props.page).toBe(2);
});

function Pagination({ total }: { total: number }) {
  const pagination = usePaginationControls(total);
  return <PaginationControls {...pagination.props} />;
}

test('<PaginationControls /> shows which rows are on the page', () => {
  render(<Pagination total={25} />);

  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 25',
  );
  expect(screen.getByRole('spinbutton')).toHaveValue('1');
  expect(screen.getByRole('spinbutton')).toHaveAttribute('max', '3');
});

test('<PaginationControls /> names the page field for screen readers', () => {
  render(<Pagination total={25} />);

  expect(screen.getByRole('spinbutton', { name: 'Page' })).toHaveValue('1');
});

test('<PaginationControls /> moves between pages', async () => {
  render(<Pagination total={25} />);
  const range = screen.getByText(/to/).parentElement!;

  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
  expect(range).toHaveTextContent('21 to 25 of 25');
  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: 'Decrease' }));
  expect(range).toHaveTextContent('11 to 20 of 25');
});

test('<PaginationControls /> lets the user clear the field and type a page', async () => {
  const user = userEvent.setup();
  render(<Pagination total={25} />);
  const input = screen.getByRole('spinbutton');
  const range = screen.getByText(/to/).parentElement!;

  await user.clear(input);
  expect(input).toHaveValue('');
  expect(range).toHaveTextContent('1 to 10 of 25');

  await user.type(input, '2');
  expect(input).toHaveValue('2');
  expect(range).toHaveTextContent('11 to 20 of 25');
});

test('<PaginationControls /> shows the current page again when left empty', async () => {
  const user = userEvent.setup();
  render(<Pagination total={25} />);
  const input = screen.getByRole('spinbutton');

  await user.type(input, '{Backspace}2');
  await user.clear(input);
  await user.tab();

  expect(input).toHaveValue('2');
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '11 to 20 of 25',
  );
});

test('<PaginationControls /> changes the page size from the menu', async () => {
  render(<Pagination total={25} />);

  await userEvent.click(screen.getByRole('button', { name: '10 per page' }));
  await userEvent.click(
    await screen.findByRole('menuitem', { name: '20 per page' }),
  );

  expect(
    screen.getByRole('button', { name: '20 per page' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 20 of 25',
  );
});

test('<PaginationControls /> takes its own page sizes', async () => {
  render(
    <PaginationControls
      limit={5}
      onLimitChange={() => {}}
      page={1}
      onPageChange={() => {}}
      total={3}
      limits={[5, 15]}
    />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent('1 to 3 of 3');
  await userEvent.click(screen.getByRole('button', { name: '5 per page' }));
  expect(
    await screen.findByRole('menuitem', { name: '15 per page' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: '10 per page' })).toBeNull();
});

test('<PaginationControlsRowLimitSelect /> picks a row limit', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <PaginationControlsRowLimitSelect
      value={20}
      onChange={onChange}
      options={[10, 20]}
    />,
  );

  const select = screen.getByRole('combobox');
  expect(select).toHaveValue('20');
  expect(screen.getByRole('option', { name: '10 rows' })).toBeInTheDocument();

  await user.selectOptions(select, '10 rows');
  expect(onChange).toHaveBeenCalledWith(10);

  rerender(
    <PaginationControlsRowLimitSelect
      value={null}
      onChange={onChange}
      options={[10, 20]}
    />,
  );
  expect(screen.getByRole('combobox')).toBeInTheDocument();
});

test('the controls wrap to a new line when there is no room', () => {
  const { container } = render(
    <PaginationControls
      limit={10}
      onLimitChange={() => {}}
      page={1}
      onPageChange={() => {}}
      total={100}
    />,
  );

  expect((container.firstChild as HTMLElement).className).toMatch(/wrap/);
});
