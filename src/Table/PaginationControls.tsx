import * as React from 'react';

import { Counter } from '../Counter';
import { Stack } from '../Layout';
import { Select } from '../Select';

type Props = {
  [key: string]: any;
};

export function PaginationControls({
  limit,
  onLimitChange,
  page,
  onPageChange,
  total,
  offset = 0
}: Props) {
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

function RowLimitSelect({ value, onChange }: any) {
  return (
    <Select
      style={{ padding: 4, width: 140 }}
      value={value}
      onChange={(e: any) => onChange(+e.target.value)}
      options={['10', '20', '50', '100'].map(rows => [rows, `${rows} rows`])}
    />
  );
}
