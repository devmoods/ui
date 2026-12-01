'use client';

import { Spreadsheet, type SpreadsheetData } from '@devmoods/ui';

const DATA: SpreadsheetData = Array.from({ length: 200 }, (_, row) => [
  `Row ${row + 1}`,
]);

// Taller than the window, so the page scrolls instead of the grid.
export default function Page() {
  return (
    <Spreadsheet
      defaultValue={DATA}
      label="Tall"
      rowCount={200}
      columnCount={3}
      style={{ height: 6500, margin: 16 }}
    />
  );
}
