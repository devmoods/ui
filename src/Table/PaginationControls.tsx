import * as React from 'react';

import { Counter } from '../Counter';
import { Stack } from '../Layout';
import { Select, SelectProps } from '../Select';

export interface PaginationControlsProps {
  limit: number;
  onLimitChange: (limit: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  total: number;
  offset?: number;
}

export function PaginationControls({
  limit,
  onLimitChange,
  page,
  onPageChange,
  total,
  offset = 0
}: PaginationControlsProps) {
  const maxPage = Math.ceil(total / Math.max(1, limit));
  return (
    <Stack horizontal alignItems="center">
      <span>
        {offset + 1}-{Math.min(offset + limit, total)} of {total}
      </span>

      <Counter
        id="page"
        name="page"
        value={page}
        onChange={e => onPageChange(e.target.value)}
        min={1}
        max={maxPage}
      />
      <RowLimitSelect onChange={onLimitChange} value={limit} />
    </Stack>
  );
}

type RowLimitSelectProps = Omit<
  SelectProps,
  'onChange' | 'options' | 'value'
> & {
  value: number | null;
  onChange: (value: number) => void;
};

function RowLimitSelect({ value, onChange }: RowLimitSelectProps) {
  return (
    <Select
      value={typeof value === 'number' ? value.toString() : value}
      onChange={e => onChange(+e.target.value)}
      options={['10', '20', '50', '100'].map(rows => [rows, `${rows} rows`])}
    />
  );
}
