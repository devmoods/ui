import * as React from 'react';

import { Counter } from '../Counter';
import { DropdownMenu } from '../DropdownMenu';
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
  limits = defaultLimits,
}: PaginationControlsProps) {
  const maxPage = Math.ceil(total / Math.max(1, limit));
  return (
    <Stack horizontal alignItems="center">
      <span style={{ whiteSpace: 'nowrap' }}>
        <span className="dmk-text-semibold">{offset + 1}</span> to{' '}
        <span className="dmk-text-semibold">
          {Math.min(offset + limit, total)}
        </span>{' '}
        of <span className="dmk-text-semibold">{total}</span>
      </span>

      <Counter
        name="page"
        value={page}
        onChange={(e) => onPageChange(+e.currentTarget.value)}
        min={1}
        max={maxPage}
      />
      <div className="dmk-margin-left-auto">
        <DropdownMenu
          label={`${limit} per page`}
          items={limits.map((value) => ({
            label: `${value} per page`,
            action: () => onLimitChange(value),
            selected: value === limit,
          }))}
          buttonProps={{ variant: 'text', size: 's' }}
        ></DropdownMenu>
      </div>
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
