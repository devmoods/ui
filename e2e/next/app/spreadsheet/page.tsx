'use client';

import { Spreadsheet, type SpreadsheetData } from '@devmoods/ui';

const DATA: SpreadsheetData = [
  ['Item', 'Price'],
  ['Coffee', 49],
  ['Tea', 30],
  ['Total', '=SUM(B2:B3)'],
];

export default function Page() {
  return (
    <Spreadsheet
      defaultValue={DATA}
      label="Prices"
      rowCount={20}
      columnCount={4}
      style={{ height: 400, margin: 16 }}
    />
  );
}
