import { clipIdFromHtml, parseTsv, toHtmlTable, toTsv } from './clipboard';

describe('toTsv', () => {
  it('puts tabs between cells and new lines between rows', () => {
    expect(
      toTsv([
        ['a', 'b'],
        ['1', ''],
      ]),
    ).toBe('a\tb\n1\t');
  });

  it('quotes cells with tabs, new lines and quotes', () => {
    expect(toTsv([['a\tb', 'line\nbreak', 'say "hi"', 'cr\r']])).toBe(
      '"a\tb"\t"line\nbreak"\t"say ""hi"""\t"cr\r"',
    );
  });
});

describe('parseTsv', () => {
  it.each<[string, string[][]]>([
    ['', []],
    ['a', [['a']]],
    [
      'a\tb\nc\td',
      [
        ['a', 'b'],
        ['c', 'd'],
      ],
    ],
    [
      'a\tb\r\nc\td\r\n',
      [
        ['a', 'b'],
        ['c', 'd'],
      ],
    ],
    ['a\rb', [['a'], ['b']]],
    ['a\t', [['a', '']]],
    ['\n\n', [[''], ['']]],
    ['"a\tb"\t"line\nbreak"', [['a\tb', 'line\nbreak']]],
    ['"say ""hi"""\tx', [['say "hi"', 'x']]],
    ['"q"\r\nx', [['q'], ['x']]],
    // Not quoted after all: the quote is part of the text.
    ['"5" tall\tx', [['"5" tall', 'x']]],
    ['"open', [['"open']]],
    ['x"y"', [['x"y"']]],
  ])('reads %j', (text, rows) => {
    expect(parseTsv(text)).toEqual(rows);
  });

  it('reads what toTsv writes', () => {
    const rows = [
      ['a\tb', 'line\nbreak', 'say "hi"'],
      ['', 'plain', '"'],
    ];

    expect(parseTsv(toTsv(rows))).toEqual(rows);
  });
});

describe('toHtmlTable', () => {
  it('makes a table with the id, and escapes the cells', () => {
    expect(
      toHtmlTable(
        [
          ['<b>&</b>', 'say "hi"'],
          ['line\nbreak', ''],
        ],
        'abc-1',
      ),
    ).toBe(
      '<table data-devmoods-spreadsheet="abc-1">' +
        '<tr><td>&lt;b&gt;&amp;&lt;/b&gt;</td><td>say &quot;hi&quot;</td></tr>' +
        '<tr><td>line<br>break</td><td></td></tr>' +
        '</table>',
    );
  });

  it.each([' a', 'a ', 'a  b', 'a\tb', 'a\n b'])(
    'keeps the spaces in %j',
    (cell) => {
      expect(toHtmlTable([[cell, 'plain text']], 'x')).toContain(
        `<td style="white-space:pre-wrap">${cell.replace('\n', '<br>')}</td><td>plain text</td>`,
      );
    },
  );
});

describe('clipIdFromHtml', () => {
  it('reads the id back', () => {
    expect(clipIdFromHtml(toHtmlTable([['a']], 'abc-1'))).toBe('abc-1');
  });

  it('reads the id after the browser changed the HTML', () => {
    expect(
      clipIdFromHtml(
        "<meta charset='utf-8'><table style=\"x\" data-devmoods-spreadsheet='abc-1'><tbody>",
      ),
    ).toBe('abc-1');
  });

  it.each([
    '',
    'just text',
    '<table><tr><td>data-devmoods-spreadsheet="abc-1"</td></tr></table>',
    '<table x-data-devmoods-spreadsheet="abc-1">',
  ])('gives no id for HTML from other apps: %j', (html) => {
    expect(clipIdFromHtml(html)).toBe('');
  });
});
