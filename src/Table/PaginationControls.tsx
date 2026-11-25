import { useCallback, useMemo, useReducer, useState } from 'react';
import { IoIosArrowBack, IoIosArrowForward } from 'react-icons/io';

import { Counter } from '../Counter';
import { DropdownMenu } from '../DropdownMenu';
import { Stack } from '../Layout';
import { Select, type SelectProps } from '../Select';
import { RichText, useText } from '../useText';

export type UsePaginationControls = ReturnType<typeof usePaginationControls>;

interface PaginationState {
  limit: number;
  page: number;
}

type PaginationAction =
  | { type: 'SET_LIMIT'; limit: number; total: number }
  | { type: 'SET_PAGE'; page: number };

function paginationReducer(
  state: PaginationState,
  action: PaginationAction,
): PaginationState {
  switch (action.type) {
    case 'SET_LIMIT': {
      const maxPage = Math.ceil(action.total / Math.max(1, action.limit));
      return {
        limit: action.limit,
        page: Math.min(state.page, Math.max(1, maxPage)),
      };
    }
    case 'SET_PAGE':
      return { ...state, page: action.page };
  }
}

export function usePaginationControls(total: number) {
  const [state, dispatch] = useReducer(paginationReducer, {
    limit: 10,
    page: 1,
  });

  const onLimitChange = useCallback(
    (limit: number) => dispatch({ type: 'SET_LIMIT', limit, total }),
    [total],
  );

  const onPageChange = useCallback(
    (page: number) => dispatch({ type: 'SET_PAGE', page }),
    [],
  );

  // When there are fewer items, for example after filtering, stay within the
  // pages that exist instead of showing an empty page.
  const maxPage = Math.max(1, Math.ceil(total / Math.max(1, state.limit)));
  const page = Math.min(Math.max(1, state.page), maxPage);
  if (page !== state.page) {
    dispatch({ type: 'SET_PAGE', page });
  }

  const props = useMemo(
    () => ({
      limit: state.limit,
      onLimitChange,
      page,
      onPageChange,
      total,
    }),
    [state.limit, page, onLimitChange, onPageChange, total],
  );

  const paginate = useCallback(
    <T,>(items: T[]) =>
      items.slice((page - 1) * state.limit, page * state.limit),
    [state.limit, page],
  );

  return { props, paginate };
}

export interface PaginationControlsProps {
  limit: number;
  onLimitChange: (limit: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  total: number;
  limits?: number[];
}

const defaultLimits = [10, 20, 50, 100];

export function PaginationControls({
  limit,
  onLimitChange,
  page,
  onPageChange,
  total,
  limits = defaultLimits,
}: PaginationControlsProps) {
  const t = useText();
  const maxPage = Math.ceil(total / Math.max(1, limit));
  const offset = limit * (Math.max(1, page) - 1);
  // A field with no number, like an empty one, keeps the page, so the user
  // can clear it and type a new one. On blur it shows the page again.
  const [hasNoNumber, setHasNoNumber] = useState(false);

  return (
    <Stack horizontal wrap alignItems="center">
      <Counter
        name="page"
        aria-label={t('pagination.page')}
        value={hasNoNumber ? '' : page}
        onChange={(e) => {
          const value = e.currentTarget.value;
          setHasNoNumber(typeof value !== 'number');
          if (typeof value === 'number') {
            onPageChange(value);
          }
        }}
        onBlur={() => setHasNoNumber(false)}
        min={1}
        max={maxPage}
        decreaseIcon={<IoIosArrowBack />}
        increaseIcon={<IoIosArrowForward />}
      />
      <span style={{ whiteSpace: 'nowrap' }}>
        <RichText
          id="pagination.range"
          values={{
            from: <span className="dmk-text-semibold">{offset + 1}</span>,
            to: (
              <span className="dmk-text-semibold">
                {Math.min(offset + limit, total)}
              </span>
            ),
            total: <span className="dmk-text-semibold">{total}</span>,
          }}
        />
      </span>

      <div className="dmk-margin-left-auto">
        <DropdownMenu
          label={t('pagination.perPage', { count: limit })}
          items={limits.map((value) => ({
            label: t('pagination.perPage', { count: value }),
            action: () => onLimitChange(value),
            selected: value === limit,
          }))}
          buttonProps={{ variant: 'text', size: 's' }}
        />
      </div>
    </Stack>
  );
}

export interface PaginationControlsRowLimitSelectProps extends Omit<
  SelectProps,
  'onChange' | 'options' | 'value'
> {
  value: number | null;
  onChange: (value: number) => void;
  options: number[];
}

export function PaginationControlsRowLimitSelect({
  value,
  onChange,
  options,
}: PaginationControlsRowLimitSelectProps) {
  const t = useText();
  return (
    <Select
      value={typeof value === 'number' ? value.toString() : value}
      onChange={(e) => onChange(+e.target.value)}
    >
      {options.map((rows) => (
        <option key={rows} value={`${rows}`}>
          {t('pagination.rows', { count: rows })}
        </option>
      ))}
    </Select>
  );
}
