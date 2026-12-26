'use client';

import { Spreadsheet, type SpreadsheetData } from '@devmoods/ui';
import { useState } from 'react';

const DATA: SpreadsheetData = [
  ['Item', 'Price'],
  ['Coffee', 49],
  ['Tea', 30],
  ['Total', '=SUM(B2:B3)'],
];

export default function Page() {
  const [pastes, setPastes] = useState(0);
  const [pagePastes, setPagePastes] = useState(0);
  const [changes, setChanges] = useState(0);

  return (
    <div onPasteCapture={() => setPagePastes((count) => count + 1)}>
      <Spreadsheet
        defaultValue={DATA}
        onPasteCapture={(event) => {
          setPastes((count) => count + 1);
          if (event.clipboardData.getData('text/plain') === 'Blocked') {
            event.preventDefault();
          }
        }}
        onChange={() => setChanges((count) => count + 1)}
        label="Prices"
        rowCount={20}
        columnCount={4}
        style={{ height: 400, margin: 16 }}
      />
      <output aria-label="Pastes">{pastes}</output>
      <output aria-label="Page captures">{pagePastes}</output>
      <output aria-label="Changes">{changes}</output>
    </div>
  );
}
