import { parseTsv, toTsv } from './clipboard';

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
