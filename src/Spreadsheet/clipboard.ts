/**
 * Text with tabs between cells and new lines between rows, the format Excel,
 * Numbers and Google Sheets use on the clipboard. Cells with tabs, new lines
 * or quotes are quoted.
 */
export function toTsv(rows: string[][]): string {
  return rows
    .map((cells) =>
      cells
        .map((cell) =>
          /[\t\n\r"]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell,
        )
        .join('\t'),
    )
    .join('\n');
}

/** Reads text from `toTsv`, Excel or Google Sheets into rows of cells. */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let cells: string[] = [];
  let cell = '';
  let i = 0;
  // A cell is quoted only when it starts with a quote.
  let atCellStart = true;

  while (i < text.length) {
    const char = text[i];
    if (atCellStart && char === '"') {
      const end = findQuoteEnd(text, i + 1);
      if (end !== -1) {
        cell = text.slice(i + 1, end).replace(/""/g, '"');
        i = end + 1;
        atCellStart = false;
        continue;
      }
    }
    atCellStart = false;
    if (char === '\t') {
      cells.push(cell);
      cell = '';
      atCellStart = true;
      i++;
    } else if (char === '\n' || char === '\r') {
      cells.push(cell);
      rows.push(cells);
      cells = [];
      cell = '';
      atCellStart = true;
      i += char === '\r' && text[i + 1] === '\n' ? 2 : 1;
    } else {
      cell += char;
      i++;
    }
  }
  // The last line has no new line after it, most of the time.
  if (!atCellStart || cells.length > 0) {
    cells.push(cell);
    rows.push(cells);
  }
  return rows;
}

// The closing quote of a quoted cell: a quote that is not doubled, and is
// followed by a tab, a new line or the end. -1 when the cell is not quoted
// after all, like `"5" tall`.
function findQuoteEnd(text: string, from: number) {
  let i = from;

  while (i < text.length) {
    if (text[i] === '"') {
      if (text[i + 1] === '"') {
        i += 2;
        continue;
      }
      const next = text[i + 1];
      if (
        next === undefined ||
        next === '\t' ||
        next === '\n' ||
        next === '\r'
      ) {
        return i;
      }
      return -1;
    }
    i++;
  }
  return -1;
}

// Marks a table on the clipboard as a copy from a sheet.
const CLIP_ATTRIBUTE = 'data-devmoods-spreadsheet';
// Bounded, so a long paste from another app with many tables stays fast.
const CLIP_ID_PATTERN = new RegExp(
  `<table\\b[^>]{0,500}\\s${CLIP_ATTRIBUTE}=["']([^"']{0,100})["']`,
);

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * The cells as an HTML table, like Excel and Google Sheets put on the
 * clipboard, so Word or a mail gets a table. `id` is kept on the table,
 * since some browsers drop our own type from the clipboard, but keep HTML.
 */
export function toHtmlTable(rows: string[][], id: string): string {
  const body = rows
    .map((cells) => `<tr>${cells.map(toHtmlCell).join('')}</tr>`)
    .join('');
  // The id has only letters, digits and dashes.
  return `<table ${CLIP_ATTRIBUTE}="${id}">${body}</table>`;
}

// HTML joins spaces and tabs, but the grid shows them. Only cells that
// need it get the style, so a copy of many rows stays small.
const KEEP_SPACES = /^\s|\s$|\s\s|\t/;

function toHtmlCell(cell: string) {
  const html = escapeHtml(cell).replace(/\r\n|\r|\n/g, '<br>');
  return KEEP_SPACES.test(cell)
    ? `<td style="white-space:pre-wrap">${html}</td>`
    : `<td>${html}</td>`;
}

/** The `id` from `toHtmlTable`, or `''` for HTML from other apps. */
export function clipIdFromHtml(html: string): string {
  return CLIP_ID_PATTERN.exec(html)?.[1] ?? '';
}
