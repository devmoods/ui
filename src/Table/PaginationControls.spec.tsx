import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import {
  PaginationControls,
  PaginationControlsRowLimitSelect,
  usePaginationControls,
} from './PaginationControls';

import { LocaleProvider } from '../LocaleProvider';
import { nbTexts } from '../texts';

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

test('starts with the given default limit', () => {
  const { result } = renderHook(() =>
    usePaginationControls(100, { defaultLimit: 25 }),
  );

  expect(result.current.props.limit).toBe(25);
  expect(result.current.paginate(items(100))).toHaveLength(25);
});

test('reports changes and keeps its own state', () => {
  const onPageChange = vi.fn();
  const onLimitChange = vi.fn();
  const { result } = renderHook(() =>
    usePaginationControls(100, { onPageChange, onLimitChange }),
  );

  act(() => result.current.props.onPageChange(4));

  expect(onPageChange).toHaveBeenLastCalledWith(4);
  expect(result.current.props.page).toBe(4);

  act(() => result.current.props.onLimitChange(50));

  expect(onLimitChange).toHaveBeenLastCalledWith(50);
  expect(onPageChange).toHaveBeenLastCalledWith(2);
  expect(result.current.props).toMatchObject({ limit: 50, page: 2 });
});

test('follows a controlled page and limit', () => {
  const onPageChange = vi.fn();
  const onLimitChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ page, total }) =>
      usePaginationControls(total, {
        page,
        onPageChange,
        limit: 20,
        onLimitChange,
      }),
    { initialProps: { page: 3, total: 100 } },
  );

  expect(result.current.props).toMatchObject({ page: 3, limit: 20 });

  act(() => result.current.props.onPageChange(4));

  expect(onPageChange).toHaveBeenLastCalledWith(4);
  expect(result.current.props.page).toBe(3);

  // The total can be 0 while the next page loads. The page stays.
  rerender({ page: 3, total: 0 });

  expect(result.current.props.page).toBe(3);
  expect(onPageChange).toHaveBeenCalledTimes(1);

  // A bigger limit gives fewer pages, so it asks to move to the last one.
  rerender({ page: 3, total: 100 });
  act(() => result.current.props.onLimitChange(50));

  expect(onLimitChange).toHaveBeenLastCalledWith(50);
  expect(onPageChange).toHaveBeenLastCalledWith(2);
  expect(result.current.props.limit).toBe(20);

  // It does not ask when the page still exists.
  onPageChange.mockClear();
  act(() => result.current.props.onLimitChange(10));

  expect(onPageChange).not.toHaveBeenCalled();
});

test('goes back to page 1 in the same render when resetPageOn changes', () => {
  const onPageChange = vi.fn();
  const pages: number[] = [];
  const { result, rerender } = renderHook(
    ({ query, total }) => {
      const pagination = usePaginationControls(total, {
        onPageChange,
        resetPageOn: [query],
      });
      pages.push(pagination.props.page);
      return pagination;
    },
    { initialProps: { query: '', total: 100 } },
  );
  act(() => result.current.props.onPageChange(5));
  onPageChange.mockClear();
  pages.length = 0;

  // Fewer rows would move it to page 2, but the new search goes to page 1.
  rerender({ query: 'a', total: 15 });

  expect(result.current.props.page).toBe(1);
  expect(pages).not.toContain(5);
  expect(pages).not.toContain(2);
  expect(onPageChange.mock.calls).toEqual([[1]]);
});

test('does not go back to page 1 when the resetPageOn values stay the same', () => {
  const onPageChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ query }) =>
      usePaginationControls(100, { onPageChange, resetPageOn: [query, 2] }),
    { initialProps: { query: 'a' } },
  );
  act(() => result.current.props.onPageChange(3));
  onPageChange.mockClear();

  // A new list with the same values, as from `resetPageOn={[query, 2]}`.
  rerender({ query: 'a' });

  expect(result.current.props.page).toBe(3);
  expect(onPageChange).not.toHaveBeenCalled();
});

test('asks the app to go to page 1 when it holds the page and resetPageOn changes', () => {
  const onPageChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ page, query }) =>
      usePaginationControls(100, { page, onPageChange, resetPageOn: [query] }),
    { initialProps: { page: 4, query: '' } },
  );

  rerender({ page: 4, query: 'a' });

  expect(onPageChange.mock.calls).toEqual([[1]]);
  // The app owns the page, so it stays until the app moves it.
  expect(result.current.props.page).toBe(4);

  // Once, not on every render.
  rerender({ page: 4, query: 'a' });

  expect(onPageChange).toHaveBeenCalledTimes(1);

  // Nothing to ask on page 1.
  rerender({ page: 1, query: 'a' });
  rerender({ page: 1, query: 'ab' });

  expect(onPageChange).toHaveBeenCalledTimes(1);
});

test('a resetPageOn with more or fewer values counts as a change', () => {
  const { result, rerender } = renderHook(
    ({ resetPageOn }) => usePaginationControls(100, { resetPageOn }),
    { initialProps: { resetPageOn: ['a'] as unknown[] } },
  );
  act(() => result.current.props.onPageChange(3));
  rerender({ resetPageOn: ['a', 'b'] });

  expect(result.current.props.page).toBe(1);

  act(() => result.current.props.onPageChange(3));
  rerender({ resetPageOn: ['a'] });

  expect(result.current.props.page).toBe(1);
});

function renderWithReset(controlled: boolean) {
  const onPageChange = vi.fn();
  const view = renderHook(
    ({ resetPageOn }: { resetPageOn: unknown[] | undefined }) =>
      usePaginationControls(100, {
        onPageChange,
        page: controlled ? 3 : undefined,
        resetPageOn,
      }),
    { initialProps: { resetPageOn: undefined as unknown[] | undefined } },
  );
  if (!controlled) {
    act(() => view.result.current.props.onPageChange(3));
  }
  onPageChange.mockClear();
  return { ...view, onPageChange };
}

test.each([false, true])(
  'turning resetPageOn on, or off and on with the same values, keeps the page (controlled: %s)',
  (controlled) => {
    const { result, rerender, onPageChange } = renderWithReset(controlled);

    // Turned on, with no values before.
    rerender({ resetPageOn: ['a'] });
    // Turned off, and on again with the same values.
    rerender({ resetPageOn: undefined });
    rerender({ resetPageOn: ['a'] });

    expect(result.current.props.page).toBe(3);
    expect(onPageChange).not.toHaveBeenCalled();
  },
);

test.each([false, true])(
  'turning resetPageOn on with other values than before it was off goes to page 1 (controlled: %s)',
  (controlled) => {
    const { result, rerender, onPageChange } = renderWithReset(controlled);
    rerender({ resetPageOn: ['a'] });

    // A page picked while it is off still counts against the values from
    // before it was off.
    rerender({ resetPageOn: undefined });
    if (!controlled) {
      act(() => result.current.props.onPageChange(4));
      onPageChange.mockClear();
    }
    rerender({ resetPageOn: ['b'] });

    expect(onPageChange.mock.calls).toEqual([[1]]);
    // The app holds the page, so it stays until the app moves it.
    expect(result.current.props.page).toBe(controlled ? 3 : 1);
  },
);

test.each([false, true])(
  'an object made during render in resetPageOn does not loop (controlled: %s)',
  (controlled) => {
    const onPageChange = vi.fn();
    let renders = 0;
    const { result, rerender } = renderHook(
      ({ page }: { page: number | undefined }) => {
        renders++;
        return usePaginationControls(100, {
          page,
          onPageChange,
          resetPageOn: [{ category: 'fruit' }],
        });
      },
      { initialProps: { page: controlled ? 3 : undefined } },
    );
    if (!controlled) {
      act(() => result.current.props.onPageChange(3));
    }

    renders = 0;
    rerender({ page: controlled ? 3 : undefined });
    rerender({ page: controlled ? 1 : undefined });
    rerender({ page: controlled ? 1 : undefined });

    // A new object is a change, so it goes to page 1, and then stays.
    expect(result.current.props.page).toBe(1);
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    expect(renders).toBeLessThan(10);
  },
);

test.each([
  { page: 0, limit: 10, rows: items(25).slice(0, 10), range: '1 to 10 of 25' },
  { page: -1, limit: 10, rows: items(25).slice(0, 10), range: '1 to 10 of 25' },
  {
    page: NaN,
    limit: 10,
    rows: items(25).slice(0, 10),
    range: '1 to 10 of 25',
  },
  {
    page: 2.5,
    limit: 10,
    rows: items(25).slice(10, 20),
    range: '11 to 20 of 25',
  },
  { page: 1, limit: 0, rows: items(25).slice(0, 1), range: '1 to 1 of 25' },
  { page: 2, limit: -5, rows: items(25).slice(1, 2), range: '2 to 2 of 25' },
  { page: 1, limit: NaN, rows: items(25).slice(0, 1), range: '1 to 1 of 25' },
  {
    page: Infinity,
    limit: 10,
    rows: items(25).slice(0, 10),
    range: '1 to 10 of 25',
  },
  {
    page: 1,
    limit: Infinity,
    rows: items(25).slice(0, 1),
    range: '1 to 1 of 25',
  },
  { page: 2, limit: 2.5, rows: items(25).slice(2, 4), range: '3 to 4 of 25' },
])(
  'shows the same rows as the range for page $page and limit $limit from the app',
  ({ page, limit, rows, range }) => {
    function Controlled() {
      const pagination = usePaginationControls(25, {
        page,
        onPageChange: () => {},
        limit,
        onLimitChange: () => {},
      });
      return (
        <>
          <output>{pagination.paginate(items(25)).join(',')}</output>
          <PaginationControls {...pagination.props} />
        </>
      );
    }
    render(<Controlled />);

    expect(screen.getByRole('status')).toHaveTextContent(rows.join(','));
    expect(screen.getByText(/to/).parentElement).toHaveTextContent(range);

    const field = screen.getByRole('spinbutton');

    expect(field).toHaveValue(
      String(Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1),
    );
  },
);

test.each([
  { page: 0, limit: 10, range: '1 to 10 of 25', value: '1' },
  { page: -1, limit: 10, range: '1 to 10 of 25', value: '1' },
  { page: 1, limit: 0, range: '1 to 1 of 25', value: '1' },
  { page: 2, limit: -5, range: '2 to 2 of 25', value: '2' },
])(
  '<PaginationControls /> shows page $page and limit $limit as a page that can be shown',
  ({ page, limit, range, value }) => {
    render(
      <PaginationControls
        page={page}
        onPageChange={() => {}}
        limit={limit}
        onLimitChange={() => {}}
        total={25}
      />,
    );

    expect(screen.getByText(/to/).parentElement).toHaveTextContent(range);
    expect(screen.getByRole('spinbutton')).toHaveValue(value);
  },
);

test('<PaginationControls /> shows 0 to 0 of 0 without rows', () => {
  render(<Pagination total={0} />);

  expect(screen.getByText(/to/).parentElement).toHaveTextContent('0 to 0 of 0');
  expect(screen.getByRole('spinbutton')).toHaveAttribute('max', '1');
});

test('<PaginationControls /> shows an empty range on a page after the last', () => {
  render(
    <PaginationControls
      page={3}
      onPageChange={() => {}}
      limit={10}
      onLimitChange={() => {}}
      total={15}
    />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '0 to 0 of 15',
  );
  expect(screen.getByRole('spinbutton')).toHaveValue('3');
});

test('<PaginationControls /> shows the rows on the last page', () => {
  render(
    <PaginationControls
      page={2}
      onPageChange={() => {}}
      limit={10}
      onLimitChange={() => {}}
      total={15}
    />,
  );

  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '11 to 15 of 15',
  );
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

test('<PaginationControls /> only changes to whole pages', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  function Pages() {
    const pagination = usePaginationControls(50, { onPageChange });
    return <PaginationControls {...pagination.props} />;
  }
  render(<Pages />);
  const input = screen.getByRole('spinbutton');

  const pages = () => onPageChange.mock.calls.map(([page]) => page);

  await user.clear(input);
  await user.type(input, '2.5');

  // The field keeps the text, so the user can fix it. "2" and "2." are
  // page 2, "2.5" is not a page.
  expect(input).toHaveValue('2.5');
  expect(pages()).toEqual([2, 2]);

  await user.type(input, '{Backspace}{Backspace}');

  expect(input).toHaveValue('2');
  expect(pages()).toEqual([2, 2, 2, 2]);

  await user.clear(input);
  await user.paste('3.5');

  expect(input).toHaveValue('3.5');
  expect(pages()).toEqual([2, 2, 2, 2]);

  // On blur the field shows the page again.
  await user.tab();

  expect(input).toHaveValue('2');
});

test('<PaginationControls /> goes to the nearest page on blur when the typed page does not exist', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  function Pages() {
    const pagination = usePaginationControls(25, { onPageChange });
    return <PaginationControls {...pagination.props} />;
  }
  render(<Pages />);
  const input = screen.getByRole('spinbutton');
  const pages = () => onPageChange.mock.calls.map(([page]) => page);

  await user.clear(input);
  await user.type(input, '9');

  expect(input).toHaveValue('9');
  expect(pages()).toEqual([]);

  await user.tab();

  expect(input).toHaveValue('3');
  expect(pages()).toEqual([3]);

  await user.clear(input);
  await user.type(input, '0');

  expect(pages()).toEqual([3]);

  await user.tab();

  expect(input).toHaveValue('1');
  expect(pages()).toEqual([3, 1]);
});

test('<PaginationControls /> keeps a page from the app when the user only tabs through', async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  function Pages() {
    const pagination = usePaginationControls(null, { page: 5, onPageChange });
    return <PaginationControls {...pagination.props} />;
  }
  render(<Pages />);
  const input = screen.getByRole('spinbutton');

  await user.click(input);
  await user.tab();

  expect(input).toHaveValue('5');
  expect(onPageChange).not.toHaveBeenCalled();
});

test('keeps the page while the total is not known', () => {
  const onPageChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ total }: { total: number | null }) =>
      usePaginationControls(total, { onPageChange }),
    { initialProps: { total: 42 as number | null } },
  );
  act(() => result.current.props.onPageChange(3));

  rerender({ total: null });

  expect(result.current.props).toMatchObject({ page: 3, total: 42 });

  // Changing the limit does not move the page either.
  act(() => result.current.props.onLimitChange(50));

  expect(result.current.props.page).toBe(3);
  expect(onPageChange).toHaveBeenCalledTimes(1);

  rerender({ total: 120 });

  expect(result.current.props).toMatchObject({ page: 3, total: 120 });

  // A known smaller total still moves the page, and says so.
  rerender({ total: 20 });

  expect(result.current.props.page).toBe(1);
  expect(onPageChange).toHaveBeenLastCalledWith(1);
  expect(onPageChange).toHaveBeenCalledTimes(2);
});

test('a total that is not a number counts as not known', () => {
  const onPageChange = vi.fn();
  const { result, rerender } = renderHook(
    ({ total }: { total: number | null }) =>
      usePaginationControls(total, { onPageChange }),
    { initialProps: { total: NaN as number | null } },
  );

  expect(result.current.props).toMatchObject({ page: 1, total: 0 });

  rerender({ total: 42 });
  act(() => result.current.props.onPageChange(3));

  // For example `Number(header)` when the header is missing.
  rerender({ total: NaN });

  expect(result.current.props).toMatchObject({ page: 3, total: 42 });

  rerender({ total: Infinity });

  expect(result.current.props).toMatchObject({ page: 3, total: 42 });

  rerender({ total: 120 });

  expect(result.current.props).toMatchObject({ page: 3, total: 120 });
  expect(onPageChange).toHaveBeenCalledTimes(1);
});

test('a negative total counts as 0', () => {
  const { result } = renderHook(() => usePaginationControls(-5));

  expect(result.current.props).toMatchObject({ page: 1, total: 0 });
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

  expect(
    await screen.findByRole('menuitemradio', { name: '10 per page' }),
  ).toHaveAttribute('aria-checked', 'true');

  await userEvent.click(
    screen.getByRole('menuitemradio', { name: '20 per page' }),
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
    await screen.findByRole('menuitemradio', { name: '15 per page' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('menuitemradio', { name: '10 per page' }),
  ).toBeNull();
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

test('<PaginationControlsRowLimitSelect /> has a name and keeps your props', () => {
  const { rerender } = render(
    <PaginationControlsRowLimitSelect
      value={10}
      onChange={() => {}}
      options={[10, 20]}
      className="custom"
    />,
  );

  expect(
    screen.getByRole('combobox', { name: 'Rows per page' }),
  ).toBeInTheDocument();
  expect(document.querySelector('.custom')).toBeInTheDocument();

  rerender(
    <PaginationControlsRowLimitSelect
      value={10}
      onChange={() => {}}
      options={[10, 20]}
      label="Show"
    />,
  );
  const select = screen.getByRole('combobox', { name: 'Show' });

  expect(select).not.toHaveAttribute('aria-label');
});

test.each([
  ['nb-NO', '1 til 10 av 12 345'],
  ['en-US', '1 to 10 of 12,345'],
  // English without a locale, like formatNumber and Money.
  [undefined, '1 to 10 of 12,345'],
])('numbers follow the locale %s', (locale, text) => {
  const { container } = render(
    <LocaleProvider
      locale={locale}
      texts={locale === 'nb-NO' ? nbTexts : undefined}
    >
      <PaginationControls
        limit={10}
        onLimitChange={() => {}}
        page={1}
        onPageChange={() => {}}
        total={12345}
      />
    </LocaleProvider>,
  );

  expect(container).toHaveTextContent(text);
});

test('a {count} in the texts is English without a locale', () => {
  render(
    <PaginationControlsRowLimitSelect
      value={1}
      onChange={() => {}}
      options={[1, 1234]}
    />,
  );

  expect(
    screen.getByRole('option', { name: '1,234 rows' }),
  ).toBeInTheDocument();
});

test('the plural form is picked from the number, not the formatted text', () => {
  render(
    <LocaleProvider locale="nb-NO" texts={nbTexts}>
      <PaginationControlsRowLimitSelect
        value={1}
        onChange={() => {}}
        options={[1, 1234]}
      />
    </LocaleProvider>,
  );

  expect(screen.getByRole('option', { name: '1 rad' })).toBeInTheDocument();
  expect(
    screen.getByRole('option', { name: '1\u00a0234 rader' }),
  ).toBeInTheDocument();
});

test('<PaginationControls /> adds no field to a form around it', () => {
  render(
    <form aria-label="Filters">
      <PaginationControls
        page={2}
        onPageChange={() => {}}
        limit={10}
        onLimitChange={() => {}}
        total={25}
      />
    </form>,
  );

  const form = screen.getByRole('form', { name: 'Filters' });

  expect([...new FormData(form as HTMLFormElement).keys()]).toEqual([]);
  expect(screen.getByRole('spinbutton', { name: 'Page' })).toHaveValue('2');
});
