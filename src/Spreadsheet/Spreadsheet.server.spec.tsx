// @vitest-environment node
import { renderToString } from 'react-dom/server';

import { Spreadsheet } from './Spreadsheet';

test('renders the first rows and columns on the server', () => {
  expect(typeof window).toBe('undefined');

  const data = Array.from({ length: 1000 }, (_, row) => [
    `Row ${row + 1}`,
    row + 1,
    `=B${row + 1}*2`,
  ]);
  const html = renderToString(<Spreadsheet defaultValue={data} />);

  expect(html).toContain('>Row 1<');
  expect(html).toContain('>6<');
  // The server can not know the size, so it renders a window of rows.
  expect(html).toContain('>Row 20<');
  expect(html).not.toContain('>Row 100<');
});

test('formats numbers the same on the server without a language', () => {
  const html = renderToString(
    <Spreadsheet
      defaultValue={[[1234.5]]}
      columns={[{ format: { style: 'currency', currency: 'NOK' } }]}
    />,
  );

  // English has a no-break space after NOK.
  expect(html).toMatch(/>NOK\s1,234\.50</);
});
