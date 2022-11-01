import * as React from 'react';

import { Counter } from '../Counter';
import { Stack } from '../Layout';
import { Select, type SelectProps } from '../Select';

export interface PaginationControlsProps {
  limit: number;
  onLimitChange: (limit: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  total: number;
  offset?: number;
  limits?: number[];
}

const defaultLimits = [10, 20, 50, 100];

export function PaginationControls({
  limit,
  onLimitChange,
  page,
  onPageChange,
  total,
  offset = 0,
  limits = defaultLimits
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
      <PaginationControlsRowLimitSelect
        onChange={onLimitChange}
        value={limit}
        options={limits}
      />
    </Stack>
  );
}

export interface PaginationControlsRowLimitSelectProps
  extends Omit<SelectProps, 'onChange' | 'options' | 'value'> {
  value: number | null;
  onChange: (value: number) => void;
  options: number[];
}

export function PaginationControlsRowLimitSelect({
  value,
  onChange,
  options
}: PaginationControlsRowLimitSelectProps) {
  return (
    <Select
      value={typeof value === 'number' ? value.toString() : value}
      onChange={e => onChange(+e.target.value)}
    >
      {options.map(rows => (
        <option key={rows} value={`${rows}`}>
          {rows} rows
        </option>
      ))}
    </Select>
  );
}
