import { useCallback, useMemo, useState } from 'react';
import { IoIosArrowBack, IoIosArrowForward } from 'react-icons/io';

import { Counter } from '../Counter';
import { DropdownMenu } from '../DropdownMenu';
import { Stack } from '../Layout';
import { Select, type SelectProps } from '../Select';

export type UsePaginationControls = ReturnType<typeof usePaginationControls>;

export function usePaginationControls(total: number) {
  const [limit, onLimitChange] = useState(10);
  const [page, onPageChange] = useState(1);

  const props = useMemo(
    () => ({ limit, onLimitChange, page, onPageChange, total }),
    [limit, onLimitChange, page, onPageChange, total],
  );

  const paginate = useCallback(
    <T,>(items: T[]) => items.slice((page - 1) * limit, page * limit),
    [limit, page],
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
  const maxPage = Math.ceil(total / Math.max(1, limit));
  const offset = limit * (Math.max(1, page) - 1);

  return (
    <Stack horizontal alignItems="center">
      <Counter
        name="page"
        value={page}
        onChange={(e) => onPageChange(+e.currentTarget.value || 1)}
        min={1}
        max={maxPage}
        decreaseIcon={<IoIosArrowBack />}
        increaseIcon={<IoIosArrowForward />}
      />
      <span style={{ whiteSpace: 'nowrap' }}>
        <span className="dmk-text-semibold">{offset + 1}</span> to{' '}
        <span className="dmk-text-semibold">
          {Math.min(offset + limit, total)}
        </span>{' '}
        of <span className="dmk-text-semibold">{total}</span>
      </span>

      <div className="dmk-margin-left-auto">
        <DropdownMenu
          label={`${limit} per page`}
          items={limits.map((value) => ({
            label: `${value} per page`,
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
  return (
    <Select
      value={typeof value === 'number' ? value.toString() : value}
      onChange={(e) => onChange(+e.target.value)}
    >
      {options.map((rows) => (
        <option key={rows} value={`${rows}`}>
          {rows} rows
        </option>
      ))}
    </Select>
  );
}
