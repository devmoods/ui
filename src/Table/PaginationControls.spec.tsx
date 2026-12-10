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

function Pagination({ total }: { total: number }) {
  const pagination = usePaginationControls(total);
  return <PaginationControls {...pagination.props} />;
}

test('usePaginationControls paginates, applies defaultLimit, and clamps page on total and limit changes', () => {
  const basic = renderHook(() => usePaginationControls(25));
  act(() => basic.result.current.props.onPageChange(3));
  expect(basic.result.current.props.page).toBe(3);
  expect(basic.result.current.paginate(items(25))).toEqual(items(25).slice(20));
  basic.unmount();

  const shrink = renderHook(({ total }) => usePaginationControls(total), {
    initialProps: { total: 100 },
  });
  act(() => shrink.result.current.props.onPageChange(5));
  shrink.rerender({ total: 15 });
  expect(shrink.result.current.props.page).toBe(2);
  expect(shrink.result.current.paginate(items(15))).toEqual(
    items(15).slice(10),
  );
  // It does not jump back to page 5 when the total grows again.
  shrink.rerender({ total: 100 });
  expect(shrink.result.current.props.page).toBe(2);
  // Shows page 1 when there are no items.
  shrink.rerender({ total: 0 });
  expect(shrink.result.current.props.page).toBe(1);
  shrink.unmount();

  const limitRange = renderHook(() => usePaginationControls(30));
  act(() => limitRange.result.current.props.onPageChange(3));
  act(() => limitRange.result.current.props.onLimitChange(20));
  expect(limitRange.result.current.props.limit).toBe(20);
  expect(limitRange.result.current.props.page).toBe(2);
  limitRange.unmount();

  const withDefault = renderHook(() =>
    usePaginationControls(100, { defaultLimit: 25 }),
  );
  expect(withDefault.result.current.props.limit).toBe(25);
  expect(withDefault.result.current.paginate(items(100))).toHaveLength(25);
  withDefault.unmount();

  const onPageChange = vi.fn();
  const onLimitChange = vi.fn();
  const uncontrolled = renderHook(() =>
    usePaginationControls(100, { onPageChange, onLimitChange }),
  );
  act(() => uncontrolled.result.current.props.onPageChange(4));
  expect(onPageChange).toHaveBeenLastCalledWith(4);
  expect(uncontrolled.result.current.props.page).toBe(4);
  act(() => uncontrolled.result.current.props.onLimitChange(50));
  expect(onLimitChange).toHaveBeenLastCalledWith(50);
  expect(onPageChange).toHaveBeenLastCalledWith(2);
  expect(uncontrolled.result.current.props).toMatchObject({
    limit: 50,
    page: 2,
  });
  uncontrolled.unmount();
});

test('usePaginationControls follows controlled props and handles unknown or invalid totals', () => {
  const onPageChange = vi.fn();
  const onLimitChange = vi.fn();
  const controlled = renderHook(
    ({ page, total }) =>
      usePaginationControls(total, {
        page,
        onPageChange,
        limit: 20,
        onLimitChange,
      }),
    { initialProps: { page: 3, total: 100 } },
  );
  expect(controlled.result.current.props).toMatchObject({ page: 3, limit: 20 });

  act(() => controlled.result.current.props.onPageChange(4));
  expect(onPageChange).toHaveBeenLastCalledWith(4);
  expect(controlled.result.current.props.page).toBe(3);

  // The total can be 0 while the next page loads. The page stays.
  controlled.rerender({ page: 3, total: 0 });
  expect(controlled.result.current.props.page).toBe(3);
  expect(onPageChange).toHaveBeenCalledTimes(1);

  // A bigger limit gives fewer pages, so it asks to move to the last one.
  controlled.rerender({ page: 3, total: 100 });
  act(() => controlled.result.current.props.onLimitChange(50));
  expect(onLimitChange).toHaveBeenLastCalledWith(50);
  expect(onPageChange).toHaveBeenLastCalledWith(2);
  expect(controlled.result.current.props.limit).toBe(20);

  // It does not ask when the page still exists.
  onPageChange.mockClear();
  act(() => controlled.result.current.props.onLimitChange(10));
  expect(onPageChange).not.toHaveBeenCalled();
  controlled.unmount();

  const onUnknownPageChange = vi.fn();
  const unknown = renderHook(
    ({ total }: { total: number | null }) =>
      usePaginationControls(total, { onPageChange: onUnknownPageChange }),
    { initialProps: { total: 42 as number | null } },
  );
  act(() => unknown.result.current.props.onPageChange(3));
  unknown.rerender({ total: null });
  expect(unknown.result.current.props).toMatchObject({ page: 3, total: 42 });
  // Changing the limit does not move the page either.
  act(() => unknown.result.current.props.onLimitChange(50));
  expect(unknown.result.current.props.page).toBe(3);
  expect(onUnknownPageChange).toHaveBeenCalledTimes(1);
  unknown.rerender({ total: 120 });
  expect(unknown.result.current.props).toMatchObject({ page: 3, total: 120 });
  // A known smaller total still moves the page, and says so.
  unknown.rerender({ total: 20 });
  expect(unknown.result.current.props.page).toBe(1);
  expect(onUnknownPageChange).toHaveBeenLastCalledWith(1);
  expect(onUnknownPageChange).toHaveBeenCalledTimes(2);
  unknown.unmount();

  const onNanPageChange = vi.fn();
  const nonNumber = renderHook(
    ({ total }: { total: number | null }) =>
      usePaginationControls(total, { onPageChange: onNanPageChange }),
    { initialProps: { total: NaN as number | null } },
  );
  expect(nonNumber.result.current.props).toMatchObject({ page: 1, total: 0 });
  nonNumber.rerender({ total: 42 });
  act(() => nonNumber.result.current.props.onPageChange(3));
  // For example `Number(header)` when the header is missing.
  nonNumber.rerender({ total: NaN });
  expect(nonNumber.result.current.props).toMatchObject({ page: 3, total: 42 });
  nonNumber.rerender({ total: Infinity });
  expect(nonNumber.result.current.props).toMatchObject({ page: 3, total: 42 });
  nonNumber.rerender({ total: 120 });
  expect(nonNumber.result.current.props).toMatchObject({ page: 3, total: 120 });
  expect(onNanPageChange).toHaveBeenCalledTimes(1);
  nonNumber.unmount();

  const negative = renderHook(() => usePaginationControls(-5));
  expect(negative.result.current.props).toMatchObject({ page: 1, total: 0 });
  negative.unmount();
});

test('clamps non-positive, fractional, and non-finite page and limit inputs consistently', () => {
  const hookCases = [
    {
      page: 0,
      limit: 10,
      rows: items(25).slice(0, 10),
      range: '1 to 10 of 25',
    },
    {
      page: -1,
      limit: 10,
      rows: items(25).slice(0, 10),
      range: '1 to 10 of 25',
    },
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
  ];

  for (const { page, limit, rows, range } of hookCases) {
    const label = `hook page=${page}, limit=${limit}`;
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
    const { unmount } = render(<Controlled />);

    expect(screen.getByRole('status'), label).toHaveTextContent(rows.join(','));
    expect(screen.getByText(/to/).parentElement, label).toHaveTextContent(
      range,
    );
    expect(screen.getByRole('spinbutton'), label).toHaveValue(
      String(Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1),
    );
    unmount();
  }

  const directCases = [
    { page: 0, limit: 10, range: '1 to 10 of 25', value: '1' },
    { page: -1, limit: 10, range: '1 to 10 of 25', value: '1' },
    { page: 1, limit: 0, range: '1 to 1 of 25', value: '1' },
    { page: 2, limit: -5, range: '2 to 2 of 25', value: '2' },
  ];

  for (const { page, limit, range, value } of directCases) {
    const label = `controls page=${page}, limit=${limit}`;
    const { unmount } = render(
      <PaginationControls
        page={page}
        onPageChange={() => {}}
        limit={limit}
        onLimitChange={() => {}}
        total={25}
      />,
    );

    expect(screen.getByText(/to/).parentElement, label).toHaveTextContent(
      range,
    );
    expect(screen.getByRole('spinbutton'), label).toHaveValue(value);
    unmount();
  }
});

test('<PaginationControls /> displays row ranges, accessible page field, and wrapping layout', () => {
  const zero = render(<Pagination total={0} />);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent('0 to 0 of 0');
  expect(screen.getByRole('spinbutton')).toHaveAttribute('max', '1');
  zero.unmount();

  const pastLast = render(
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
  pastLast.unmount();

  const lastPage = render(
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
  lastPage.unmount();

  const normal = render(<Pagination total={25} />);
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 10 of 25',
  );
  const input = screen.getByRole('spinbutton', { name: 'Page' });
  expect(input).toHaveValue('1');
  expect(input).toHaveAttribute('max', '3');
  expect((normal.container.firstChild as HTMLElement).className).toMatch(
    /wrap/,
  );
  normal.unmount();
});

test('<PaginationControls /> navigates pages via buttons and typing, restoring page when left empty', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<Pagination total={25} />);
  const range = screen.getByText(/to/).parentElement!;

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(range).toHaveTextContent('21 to 25 of 25');
  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Decrease' }));
  expect(range).toHaveTextContent('11 to 20 of 25');
  unmount();

  const typed = render(<Pagination total={25} />);
  const input = screen.getByRole('spinbutton');
  const typedRange = screen.getByText(/to/).parentElement!;

  await user.clear(input);
  expect(input).toHaveValue('');
  expect(typedRange).toHaveTextContent('1 to 10 of 25');

  await user.type(input, '2');
  expect(input).toHaveValue('2');
  expect(typedRange).toHaveTextContent('11 to 20 of 25');

  await user.clear(input);
  await user.tab();
  expect(input).toHaveValue('2');
  expect(typedRange).toHaveTextContent('11 to 20 of 25');
  typed.unmount();
});

test('<PaginationControls /> ignores fractional page input and clamps out-of-range typed pages on blur', async () => {
  const user = userEvent.setup();
  const onWholePageChange = vi.fn();
  function WholePages() {
    const pagination = usePaginationControls(50, {
      onPageChange: onWholePageChange,
    });
    return <PaginationControls {...pagination.props} />;
  }
  const whole = render(<WholePages />);
  const wholeInput = screen.getByRole('spinbutton');
  const wholePages = () => onWholePageChange.mock.calls.map(([page]) => page);

  await user.clear(wholeInput);
  await user.type(wholeInput, '2.5');
  // The field keeps the text, so the user can fix it. "2" and "2." are
  // page 2, "2.5" is not a page.
  expect(wholeInput).toHaveValue('2.5');
  expect(wholePages()).toEqual([2, 2]);

  await user.type(wholeInput, '{Backspace}{Backspace}');
  expect(wholeInput).toHaveValue('2');
  expect(wholePages()).toEqual([2, 2, 2, 2]);

  await user.clear(wholeInput);
  await user.paste('3.5');
  expect(wholeInput).toHaveValue('3.5');
  expect(wholePages()).toEqual([2, 2, 2, 2]);

  // On blur the field shows the page again.
  await user.tab();
  expect(wholeInput).toHaveValue('2');
  whole.unmount();

  const onClampPageChange = vi.fn();
  function ClampPages() {
    const pagination = usePaginationControls(25, {
      onPageChange: onClampPageChange,
    });
    return <PaginationControls {...pagination.props} />;
  }
  const clamp = render(<ClampPages />);
  const clampInput = screen.getByRole('spinbutton');
  const clampPages = () => onClampPageChange.mock.calls.map(([page]) => page);

  await user.clear(clampInput);
  await user.type(clampInput, '9');
  expect(clampInput).toHaveValue('9');
  expect(clampPages()).toEqual([]);

  await user.tab();
  expect(clampInput).toHaveValue('3');
  expect(clampPages()).toEqual([3]);

  await user.clear(clampInput);
  await user.type(clampInput, '0');
  expect(clampPages()).toEqual([3]);
  await user.tab();
  expect(clampInput).toHaveValue('1');
  expect(clampPages()).toEqual([3, 1]);
  clamp.unmount();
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

test('<PaginationControls /> changes page size from default and custom limit menus', async () => {
  const user = userEvent.setup();
  const defaultMenu = render(<Pagination total={25} />);

  await user.click(screen.getByRole('button', { name: '10 per page' }));
  expect(
    await screen.findByRole('menuitemcheckbox', { name: '10 per page' }),
  ).toHaveAttribute('aria-checked', 'true');
  await user.click(
    screen.getByRole('menuitemcheckbox', { name: '20 per page' }),
  );
  expect(
    screen.getByRole('button', { name: '20 per page' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/to/).parentElement).toHaveTextContent(
    '1 to 20 of 25',
  );
  defaultMenu.unmount();

  const customMenu = render(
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
  await user.click(screen.getByRole('button', { name: '5 per page' }));
  expect(
    await screen.findByRole('menuitemcheckbox', { name: '15 per page' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('menuitemcheckbox', { name: '10 per page' }),
  ).toBeNull();
  customMenu.unmount();
});

test('<PaginationControlsRowLimitSelect /> picks a row limit, has a name, and keeps user props', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <PaginationControlsRowLimitSelect
      value={20}
      onChange={onChange}
      options={[10, 20]}
      className="custom"
    />,
  );

  const select = screen.getByRole('combobox', { name: 'Rows per page' });
  expect(select).toHaveValue('20');
  expect(document.querySelector('.custom')).toBeInTheDocument();
  expect(screen.getByRole('option', { name: '10 rows' })).toBeInTheDocument();

  await user.selectOptions(select, '10 rows');
  expect(onChange).toHaveBeenCalledWith(10);

  rerender(
    <PaginationControlsRowLimitSelect
      value={null}
      onChange={onChange}
      options={[10, 20]}
      label="Show"
    />,
  );
  const labeled = screen.getByRole('combobox', { name: 'Show' });
  expect(labeled).toBeInTheDocument();
  expect(labeled).not.toHaveAttribute('aria-label');
});

test('formats numbers and pluralized row counts according to locale', () => {
  const localeCases: [string | undefined, string][] = [
    ['nb-NO', '1 til 10 av 12 345'],
    ['en-US', '1 to 10 of 12,345'],
    // English without a locale, like formatNumber and Money.
    [undefined, '1 to 10 of 12,345'],
  ];

  for (const [locale, text] of localeCases) {
    const { container, unmount } = render(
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
    expect(container, `locale=${locale ?? 'default'}`).toHaveTextContent(text);
    unmount();
  }

  // A {count} in the texts is English without a locale.
  const englishSelect = render(
    <PaginationControlsRowLimitSelect
      value={1}
      onChange={() => {}}
      options={[1, 1234]}
    />,
  );
  expect(
    screen.getByRole('option', { name: '1,234 rows' }),
  ).toBeInTheDocument();
  englishSelect.unmount();

  // The plural form is picked from the number, not the formatted text.
  const nbSelect = render(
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
  nbSelect.unmount();
});
